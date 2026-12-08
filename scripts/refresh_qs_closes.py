"""Publish a daily, cash-market closing-price snapshot, not a strategy replay."""
from datetime import timedelta
import json
import math
from pathlib import Path
import tempfile

import exchange_calendars as xc
import pandas as pd
import yfinance as yf

ROOT = Path(__file__).resolve().parents[1]
SNAPSHOT = ROOT / 'site' / 'qs-closes.json'
SYMBOLS = ('SOXL', 'TQQQ')
DELAY = pd.Timedelta(hours=1)


def eligible_session(now, calendar):
    today = now.tz_convert('America/New_York').date()
    session = calendar.date_to_session(pd.Timestamp(today), direction='previous')
    if now < calendar.session_close(session) + DELAY:
        session = calendar.previous_session(session)
    return session.date()


def get_close(symbol, session):
    t = yf.Ticker(symbol)
    rows = t.history(start=session.isoformat(), end=(session + timedelta(days=1)).isoformat(),
                     interval='1d', prepost=False, auto_adjust=False, actions=False,
                     repair=False, keepna=True, timeout=15, raise_errors=True)
    if len(rows) != 1 or rows.index.tz is None or rows.index[0].tz_convert('America/New_York').date() != session:
        raise ValueError('Missing or mismatched daily bar: ' + symbol)
    return float(rows['Close'].iloc[0])


def refresh(path, now, fetch=get_close):
    session = eligible_session(now, xc.get_calendar('XNYS'))
    date = session.isoformat()
    if path.is_file() and json.loads(path.read_text())['session'] >= date:
        return False
    closes = {}
    for symbol in SYMBOLS:
        value = fetch(symbol, session)
        if not math.isfinite(value) or value <= 0:
            raise ValueError('Invalid close: ' + symbol)
        closes[symbol] = round(value, 4)
    value = {'session': date, 'closes': closes, 'currency': 'USD', 'source': 'Yahoo Finance',
             'fetchedAt': now.isoformat(timespec='seconds')}
    stage = None
    try:
        with tempfile.NamedTemporaryFile('w', dir=path.parent, delete=False) as out:
            stage = Path(out.name)
            json.dump(value, out, indent=2, allow_nan=False)
            out.write('\n')
        stage.replace(path)
    finally:
        if stage is not None:
            stage.unlink(missing_ok=True)
    return True


if __name__ == '__main__':
    print('Published complete regular-session closes.' if refresh(SNAPSHOT, pd.Timestamp.now(tz='UTC'))
          else 'Latest eligible closing session already saved; no market request made.')

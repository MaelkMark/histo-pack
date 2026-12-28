"""ISO dates with BCE years. The map shifts BCE topics by SHIFT years, a multiple of 400."""
import re

SHIFT = 4000


def shift(value, years=SHIFT):
    match = re.fullmatch(r'(-?\d{4,6})(-\d\d)?(-\d\d)?', value)
    if not match:
        raise ValueError(f'Invalid date: {value}')
    year = int(match[1]) + years
    if not 1 <= year <= 9999:
        raise ValueError(f'Year out of range: {value}')
    return f'{year:04d}' + (match[2] or '') + (match[3] or '')

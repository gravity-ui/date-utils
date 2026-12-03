import MockDate from 'mockdate';

import {dateTime, dateTimeParse, settings} from '../index';

const FORMAT = 'YYYY-MM-DD HH:mm:ss';
const NOW = '2026-11-24T12:34:56.000Z';

beforeEach(() => {
    MockDate.set(NOW);
});

afterEach(() => {
    MockDate.reset();
    settings.setDefaultTimeZone('system');
});

describe.each(['UTC', 'Europe/Moscow', 'America/New_York', 'system'])(
    'parsing with timeZone=%s',
    (timeZone) => {
        test.each([
            ['2026-11-24', undefined],
            ['2026-11-24', 'YYYY-MM-DD'],
            ['24.11.2026', 'DD.MM.YYYY'],
            ['2026-11-24T01:02:03', undefined],
            ['2026-11-24 01:02:03', 'YYYY-MM-DD HH:mm:ss'],
            ['2026-11-24 XxZ', 'YYYY-MM-DD [XxZ]'],
            ['2026/11/24', undefined],
            ['2026-11-24 ', undefined],
        ])('parses wall-clock input %p with format %p', (input, format) => {
            const date = dateTimeParse(input, {format, timeZone});
            const time = input.includes('01:02:03') ? '01:02:03' : '00:00:00';

            expect(date?.format(FORMAT)).toBe(`2026-11-24 ${time}`);
        });

        test.each([
            ['2026-11-24T00:00:00Z', '2026-11-24T00:00:00.000Z'],
            ['2026-11-24T00:00:00+03:00', '2026-11-23T21:00:00.000Z'],
            ['2026-11-24T00:00:00-05:00', '2026-11-24T05:00:00.000Z'],
            ['2026-11-24T00:00:00[Asia/Tokyo]', '2026-11-23T15:00:00.000Z'],
            [
                'Tue Nov 24 2026 00:00:00 GMT+0300 (Moscow Standard Time)',
                '2026-11-23T21:00:00.000Z',
            ],
            ['November 24, 2026 00:00 +03', '2026-11-23T21:00:00.000Z'],
            ['November 24, 2026 00:00 +3 (comment)', '2026-11-23T21:00:00.000Z'],
        ])('preserves the instant in input %p', (input, expected) => {
            expect(dateTimeParse(input, {timeZone})?.toISOString()).toBe(expected);
        });

        it('preserves the instant in a formatted input with an explicit offset', () => {
            const format = 'YYYY-MM-DDTHH:mm:ssZ';
            const input = dateTime({input: new Date(NOW)}).format(format);

            expect(dateTimeParse(input, {format, timeZone})?.toISOString()).toBe(NOW);
        });

        test.each([Date.parse(NOW), new Date(NOW), dateTime({input: new Date(NOW)})])(
            'preserves the instant in timestamp input %p',
            (input) => {
                expect(dateTimeParse(input, {timeZone})?.toISOString()).toBe(NOW);
            },
        );

        test.each([
            ['now', NOW],
            ['now-6h', '2026-11-24T06:34:56.000Z'],
        ])('preserves relative input %p', (input, expected) => {
            expect(dateTimeParse(input, {timeZone})?.toISOString()).toBe(expected);
        });

        it('rounds relative input in the requested zone', () => {
            expect(dateTimeParse('now/d', {timeZone})?.format(FORMAT)).toBe('2026-11-24 00:00:00');
            expect(dateTimeParse('now/d', {timeZone, roundUp: true})?.format(FORMAT)).toBe(
                '2026-11-24 23:59:59',
            );
            expect(dateTimeParse('now', {timeZone, allowRelative: false})).toBeUndefined();
        });
    },
);

it('parses the reported date at midnight UTC', () => {
    const date = dateTimeParse('2026-11-24', {format: 'YYYY-MM-DD', timeZone: 'UTC'});

    expect(date?.format(`${FORMAT} Z`)).toBe('2026-11-24 00:00:00 +00:00');
});

test.each([
    ['2026-03-08T02:30:00', undefined],
    ['2026-03-08 02:30:00', FORMAT],
    ['03/08/2026 02:30:00', undefined],
])('does not apply the system DST gap to UTC input %p', (input, format) => {
    expect(dateTimeParse(input, {format, timeZone: 'UTC'})?.toISOString()).toBe(
        '2026-03-08T02:30:00.000Z',
    );
});

test.each([
    ['2026-01-24', '2026-01-24T05:00:00.000Z'],
    ['2026-07-24', '2026-07-24T04:00:00.000Z'],
])('uses the target zone offset at the input date %p', (input, expected) => {
    for (const format of [undefined, 'YYYY-MM-DD']) {
        expect(dateTimeParse(input, {format, timeZone: 'America/New_York'})?.toISOString()).toBe(
            expected,
        );
    }
});

test.each([
    ['2026-03-08 02:30:00', '2026-03-08 03:30:00 -04:00'],
    ['2026-11-01 01:30:00', '2026-11-01 01:30:00 -05:00'],
])('uses consistent target DST handling with and without a format for %p', (input, expected) => {
    for (const format of [undefined, FORMAT]) {
        const date = dateTimeParse(input, {format, timeZone: 'America/New_York'});

        expect(date?.format(`${FORMAT} Z`)).toBe(expected);
    }
});

it('uses the default time zone when no zone is supplied', () => {
    settings.setDefaultTimeZone('UTC');

    for (const format of [undefined, 'YYYY-MM-DD']) {
        expect(dateTimeParse('2026-11-24', {format})?.toISOString()).toBe(
            '2026-11-24T00:00:00.000Z',
        );
    }
});

it('preserves localized strict parsing', () => {
    expect(
        dateTimeParse('24 ноября 2026', {
            format: 'DD MMMM YYYY',
            lang: 'ru',
            timeZone: 'UTC',
        })?.toISOString(),
    ).toBe('2026-11-24T00:00:00.000Z');
});

test.each(['2026-02-30', '2026-13-24', '24.11.2026', 'invalid'])(
    'still rejects invalid strict input %p',
    (input) => {
        expect(dateTimeParse(input, {format: 'YYYY-MM-DD', timeZone: 'UTC'})).toBeUndefined();
    },
);

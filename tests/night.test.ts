import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { readNight } from '../src/night';

// The program on the Pi has no ".py" in its name, so Python needs help to load it.
const LOAD = `
import json, sys, types
screen = types.ModuleType('screen')
exec(compile(open('pi/wall-screen').read(), 'pi/wall-screen', 'exec'), screen.__dict__)
`;
const python = (code: string) => JSON.parse(execFileSync('python3', ['-c', LOAD + code], { encoding: 'utf8' }));
const FIRST = { on: true, from: '22:00', until: '06:00' };

test('night is right on both sides of midnight, and never when it is off', () => {
  const nights = python(`
def at(times, **hours): return [screen.is_night(t, {'on': True, **hours}) for t in times]
times = ['22:59', '23:00', '00:00', '05:59', '06:00', '12:00']
early = ['00:59', '01:00', '04:59', '05:00', '23:00']
off = {'on': False, 'from': '23:00', 'until': '06:00'}
print(json.dumps([at(times, **{'from': '23:00', 'until': '06:00'}), at(early, **{'from': '01:00', 'until': '05:00'}), screen.is_night('00:00', off)]))`);
  expect(nights).toEqual([[false, true, true, true, false, false], [false, true, true, false, false], false]);
});

test('the Pi knows when the finger is off the screen, so it gives the touches back at once', () => {
  const seen = python(`
import os, struct
event = lambda kind, code, value: struct.pack('llHHi', 0, 0, kind, code, value)
read, write = os.pipe()
touch = screen.Touch()
touch.files = {'screen': read}
out = []
for data in [event(1, 0x14A, 1) + event(3, 0x35, 500), event(3, 0x35, 520), event(1, 0x14A, 0)]:
    os.write(write, data)
    out.append([touch.wait(1), touch.down])
out.append([touch.wait(0.01), touch.down])
print(json.dumps(out))`);
  expect(seen).toEqual([[true, true], [true, true], [true, false], [false, false]]);
});

test('the app and the Pi accept the same hours', () => {
  const good = { on: false, from: '21:15', until: '07:00' };
  const wrong = [{}, { on: true }, { ...good, on: 'yes' }, { ...good, from: '24:00' }, { ...good, from: '9:00' }, { ...good, until: '21:15' }, { ...good, until: 7 }, { ...good, from: '21:15\n' }];
  expect(readNight({ ...good, more: 1 })).toEqual(good);
  expect(readNight(undefined)).toEqual(FIRST);
  for (const data of wrong) expect(readNight(data), JSON.stringify(data)).toEqual(FIRST);
  const texts = [JSON.stringify({ ...good, more: 1 }), ...wrong.map((data) => JSON.stringify(data)), 'null', '[]', '', '{"on":'];
  const read = python(`print(json.dumps([screen.read_hours(t) for t in json.loads(${JSON.stringify(JSON.stringify(texts))})]))`);
  expect(read).toEqual([good, ...texts.slice(1).map(() => null)]);
});

test('at night the brightness goes to 0, and the one of the day comes back, also after a power cut', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'light-')), 'state', 'brightness');
  const seen = python(`
now, broken = 65, False
def talk(self, name, *data, answer=False):
    global now
    if broken: raise OSError()
    if not answer:
        now = data[3]
        return
    got = [0x6e, 0x88, 2, 0, 0x10, 0, 0, 100, 0, now]
    check = 0x50
    for byte in got: check ^= byte
    return bytes([*got, check])
screen.Light.talk = talk
def light(): return screen.Light(${JSON.stringify(path)})
seen = []
def see(done): seen.append([done, now])
see(light().restore('x'))
see(light().dim('x'))
see(light().dim('x'))
see(light().restore('x'))
now = 30
see(light().restore('x'))
import os
os.remove(${JSON.stringify(path)}); now = 0
see(light().restore('x'))
broken = True
see(light().dim('x'))
screen.Light.talk = lambda *a, **b: bytes(range(11))
see(light().restore('x'))
print(json.dumps(seen))`);
  // Not touched, dark, dark again, back, chosen by a person, no file, no answer, random bytes.
  expect(seen).toEqual([[true, 65], [true, 0], [true, 0], [true, 65], [true, 30], [true, 80], [false, 80], [false, 80]]);
});

test('the picture never stops, because the touch panel would lose its power', () => {
  expect(readFileSync('pi/wall-screen', 'utf8')).not.toContain('--off');
});

test('the Pi takes hours from our site only, and keeps them for the next start', async () => {
  const path = join(mkdtempSync(join(tmpdir(), 'night-')), 'state', 'hours.json');
  const start = `${LOAD}
hours = screen.Hours(sys.argv[1])
server = screen.listen(hours, 0)
print(server.server_port, flush=True)
sys.stdin.read()`;
  const pi = spawn('python3', ['-c', start, path], { stdio: ['pipe', 'pipe', 'inherit'] });
  try {
    const port = Number(await new Promise((resolve) => pi.stdout.once('data', resolve)));
    const send = (body: string, origin?: string) => new Promise((resolve, reject) => {
      const headers = { 'Content-Length': Buffer.byteLength(body), ...(origin && { Origin: origin }) };
      request({ host: '127.0.0.1', port, path: '/night', method: 'POST', headers }, (answer) => resolve(answer.resume().statusCode)).on('error', reject).end(body);
    });
    const site = 'https://family-calendar-23f1b.web.app';
    const hours = { on: true, from: '21:00', until: '07:00' };
    const text = JSON.stringify(hours);
    expect(await send(text)).toBe(403);
    expect(await send(text, 'https://example.com')).toBe(403);
    expect(await send(text, `${site}.example.com`)).toBe(403);
    expect(await send('{"on":true}', site)).toBe(400);
    expect(await send(text + ' '.repeat(2000), site)).toBe(400);
    expect(() => readFileSync(path)).toThrow();
    expect(await send(text, site)).toBe(204);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual(hours);
    const next = execFileSync('python3', ['-c', `${LOAD}print(json.dumps([screen.Hours(sys.argv[1]).now, screen.Hours('pi/rc.xml').now]))`, path], { encoding: 'utf8' });
    expect(JSON.parse(next)).toEqual([hours, FIRST]);
  } finally {
    pi.kill();
  }
});

with open(r'd:\myProject\抽卡项目\managment\src\components\DigitalPackOpeningStage.tsx', 'r', encoding='utf-8') as f:
    code = f.read()

# 1. Replace boxOf with boxStyle
code = code.replace(
    'const boxOf = ([l, t, w]: (number | string)[]) => `left:${l}%;top:${t}%;width:${w}%;`;',
    'const boxStyle = ([l, t, w]: (number | string)[]) => ({\n  left: `${l}%`,\n  top: `${t}%`,\n  width: `${w}%`,\n});'
)

code = code.replace(
    'style={{ cssText: boxOf(e) } as any}',
    'style={boxStyle(e)}'
)
code = code.replace(
    'style={{ cssText: boxOf(ART_SPARKLE.mouth) } as any}',
    'style={boxStyle(ART_SPARKLE.mouth)}'
)
code = code.replace(
    'style={{ cssText: boxOf(ART_SPARKLE.ouch) } as any}',
    'style={boxStyle(ART_SPARKLE.ouch)}'
)
code = code.replace(
    'style={{ cssText: boxOf(ART_SPARKLE.sweat) } as any}',
    'style={boxStyle(ART_SPARKLE.sweat)}'
)

# 2. Fix dt and n in frame loop
old_dt = '''    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - s.last) / 1000);
      s.last = now;
      s.t += dt;'''

new_dt = '''    const frame = (now: number) => {
      const rawDt = (now - s.last) / 1000;
      s.last = now;
      if (rawDt <= 0.0001) {
        s.rafId = requestAnimationFrame(frame);
        return;
      }
      const dt = Math.min(0.05, rawDt);
      s.t += dt;'''

code = code.replace(old_dt, new_dt)

old_n = '''      const n = Math.ceil(dt * 240);
      const h = dt / n;'''

new_n = '''      const n = Math.max(1, Math.ceil(dt * 240));
      const h = dt / n;'''

code = code.replace(old_n, new_n)

# 3. In enter(), reset s.last and cardPose.s
old_enter_springs = '''    for (const spring of [
      s.tear.p,
      s.tear.th,
      s.tear.ph,
      s.squeeze,
      s.glow,
      ...Object.values(s.P),
      ...Object.values(s.cardPose),
    ]) {
      spring.x = spring.to = spring.v = 0;
    }
    for (const spring of Object.values(s.P)) spring.set(0.7, 0.28);
    s.cardPose.s.x = s.cardPose.s.to = 0.86;
    s.cardPose.s.set(0.65, 0.18);'''

new_enter_springs = '''    s.last = performance.now();
    for (const spring of [
      s.tear.p,
      s.tear.th,
      s.tear.ph,
      s.squeeze,
      s.glow,
      ...Object.values(s.P),
      ...Object.values(s.cardPose),
    ]) {
      spring.x = spring.to = spring.v = 0;
    }
    for (const spring of Object.values(s.P)) spring.set(0.7, 0.28);
    s.cardPose.s.x = s.cardPose.s.to = 0.86;
    s.cardPose.s.set(0.65, 0.18);'''

code = code.replace(old_enter_springs, new_enter_springs)

with open(r'd:\myProject\抽卡项目\managment\src\components\DigitalPackOpeningStage.tsx', 'w', encoding='utf-8') as f:
    f.write(code)

print('fix_all.py completed successfully')

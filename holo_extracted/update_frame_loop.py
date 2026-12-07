with open(r'd:\myProject\抽卡项目\managment\src\components\DigitalPackOpeningStage.tsx', 'r', encoding='utf-8') as f:
    code = f.read()

# Replace the frame loop setup and wrap in try-catch
old_frame_start = '''    const frame = (now: number) => {
      const rawDt = (now - s.last) / 1000;
      s.last = now;
      if (rawDt <= 0.0001) {
        s.rafId = requestAnimationFrame(frame);
        return;
      }
      const dt = Math.min(0.05, rawDt);
      s.t += dt;'''

new_frame_start = '''    const frame = (now: number) => {
      (window as any).__STAGE_FRAME_COUNT = ((window as any).__STAGE_FRAME_COUNT || 0) + 1;
      try {
        const rawDt = (now - s.last) / 1000;
        s.last = now;
        if (rawDt <= 0.0001) {
          s.rafId = requestAnimationFrame(frame);
          return;
        }
        const dt = Math.min(0.05, rawDt);
        s.t += dt;'''

code = code.replace(old_frame_start, new_frame_start)

old_frame_end = '''      s.rafId = requestAnimationFrame(frame);
    };

    s.rafId = requestAnimationFrame(frame);
    return () => {
      if (s.rafId) cancelAnimationFrame(s.rafId);
    };
  }, [clips, onStage, openPack, pour, yAt]);'''

new_frame_end = '''      } catch (err) {
        console.error('[DigitalPackStage Frame Error]:', err);
      }
      s.rafId = requestAnimationFrame(frame);
    };

    s.rafId = requestAnimationFrame(frame);
    return () => {
      if (s.rafId) cancelAnimationFrame(s.rafId);
    };
  }, []);'''

code = code.replace(old_frame_end, new_frame_end)

with open(r'd:\myProject\抽卡项目\managment\src\components\DigitalPackOpeningStage.tsx', 'w', encoding='utf-8') as f:
    f.write(code)

print('Updated frame loop in DigitalPackOpeningStage.tsx')

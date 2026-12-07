with open(r'd:\myProject\抽卡项目\holo_extracted\holo.js', 'r', encoding='utf-8') as f:
    js = f.read()

lines = js.splitlines()
print(f"Total lines: {len(lines)}")

# Let's search for audio and tearing logic
sections = []
for i, line in enumerate(lines):
    if any(keyword in line for keyword in ['AudioContext', 'webkitAudioContext', 'addEventListener', 'pointerdown', 'pointermove', 'pointerup', 'clipPath', 'polygon', 'spring', 'requestAnimationFrame', 'sound', 'tear', 'pull']):
        sections.append((i+1, line.strip()[:100]))

print(f"Found {len(sections)} key lines. Showing first 30:")
for line_no, text in sections[:30]:
    print(f"L{line_no}: {text}")

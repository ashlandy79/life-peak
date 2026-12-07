import re

with open(r'd:\myProject\抽卡项目\holo_extracted\holo.html', 'r', encoding='utf-8') as f:
    html = f.read()

# Let's inspect everything inside #scene, replacing svg inner content with '...'
scene_match = re.search(r'(<div[^>]*id="scene"[^>]*>.*?</main>)', html, re.DOTALL)
if scene_match:
    scene_html = scene_match.group(1)
    # shorten svg
    short_svg = re.sub(r'(<svg[^>]*>).*?(</svg>)', r'\1<!-- svg contents -->\2', scene_html, flags=re.DOTALL)
    print("Scene structure:")
    print(short_svg[:4000])

print("\n--- Analysing holo.js ---")
with open(r'd:\myProject\抽卡项目\holo_extracted\holo.js', 'r', encoding='utf-8') as f:
    js = f.read()

print("JS Length:", len(js))
# Find functions in holo.js
functions = re.findall(r'(?:function\s+([a-zA-Z0-9_$]+)|const\s+([a-zA-Z0-9_$]+)\s*=\s*(?:\([^)]*\)|[a-zA-Z0-9_$]+)\s*=>)', js)
fn_names = [f[0] or f[1] for f in functions if f[0] or f[1]]
print("Top-level functions/constants:", fn_names[:30])

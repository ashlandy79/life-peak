with open(r'd:\myProject\抽卡项目\holo_extracted\holo.html', 'r', encoding='utf-8') as f:
    html = f.read()

# Let's find #pack and print its children
import re
pack_match = re.search(r'(<div class="pack"[^>]*>)(.*?)(</div>\s*</div>\s*<canvas|\s*<div class="card")', html, re.DOTALL)
if pack_match:
    pack_open = pack_match.group(1)
    pack_body = pack_match.group(2)
    print("Pack open tag:", pack_open[:200])
    # let's see child elements
    tags = re.findall(r'<([a-zA-Z0-9]+)\s+class="([^"]+)"', pack_body)
    for t, c in tags:
        print(f"<{t} class='{c}'>")

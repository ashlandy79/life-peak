import re

with open(r'd:\myProject\抽卡项目\holo_extracted\holo.html', 'r', encoding='utf-8') as f:
    html = f.read()

# Let's inspect ids and classes
print("All IDs found:")
ids = set(re.findall(r'id=["\']([^"\']+)["\']', html))
for i in sorted(ids):
    print(" -", i)

print("\nPack element snippet:")
pack_match = re.search(r'(<div[^>]*class="pack"[^>]*>.*?)(?=<div class="cards"|<button)', html, re.DOTALL)
if pack_match:
    print(pack_match.group(1)[:2000])
else:
    print("No direct pack match, searching for id='pack'...")
    pack_match2 = re.search(r'(<div[^>]*id="pack"[^>]*>.*?)(?=<div class="cards"|<button)', html, re.DOTALL)
    if pack_match2:
        print(pack_match2.group(1)[:2000])

print("\nStructure search around pack and flap:")
matches = re.findall(r'<([a-zA-Z0-9]+)[^>]*\b(id|class)=["\']([^"\']+)["\'][^>]*>', html)
for tag, attr, val in matches[:40]:
    print(f"<{tag} {attr}='{val}'>")

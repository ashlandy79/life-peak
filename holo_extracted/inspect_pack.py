with open(r'd:\myProject\抽卡项目\holo_extracted\holo.html', 'r', encoding='utf-8') as f:
    html = f.read()

idx = html.find('id="pack"')
end_idx = html.find('<div class="cards"', idx)
print(f"Pack length: {end_idx - idx}")
pack_html = html[idx:end_idx]

# Let's replace the giant shine url with SHINE_URL to make it readable
import re
readable = re.sub(r'--shine: url\([^)]+\)', '--shine: url(...)', pack_html)
print(readable)

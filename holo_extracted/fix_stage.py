with open(r'd:\myProject\抽卡项目\managment\src\components\DigitalPackOpeningStage.tsx', 'r', encoding='utf-8') as f:
    text = f.read()

# fix boxOf
text = text.replace(
    'const boxOf = ([l, t, w]: number[]) => `left:${l}%;top:${t}%;width:${w}%;`;',
    'const boxOf = ([l, t, w]: (number | string)[]) => `left:${l}%;top:${t}%;width:${w}%;`;'
)

# fix pack?.name
text = text.replace("{pack?.name || 'LIFE PACK'}", "{pack?.title || 'LIFE PACK'}")

# fix e[3] as string etc.
text = text.replace(
    '<img className="pupil" src={e[3]} alt="" />',
    '<img className="pupil" src={e[3] as string} alt="" />'
)
text = text.replace(
    'src={ART_SPARKLE.mouth[3]}',
    'src={ART_SPARKLE.mouth[3] as string}'
)
text = text.replace(
    'src={ART_SPARKLE.ouch[3]}',
    'src={ART_SPARKLE.ouch[3] as string}'
)
text = text.replace(
    'src={ART_SPARKLE.sweat[3]}',
    'src={ART_SPARKLE.sweat[3] as string}'
)

with open(r'd:\myProject\抽卡项目\managment\src\components\DigitalPackOpeningStage.tsx', 'w', encoding='utf-8') as f:
    f.write(text)

print('Updated DigitalPackOpeningStage.tsx successfully')

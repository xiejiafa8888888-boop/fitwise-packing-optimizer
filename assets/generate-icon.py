from pathlib import Path

from PIL import Image, ImageDraw


size = 1024
image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
draw = ImageDraw.Draw(image)

draw.rounded_rectangle(
    (0, 0, size - 1, size - 1),
    radius=224,
    fill="#0b1216",
)
draw.rounded_rectangle(
    (164, 164, size - 164, size - 164),
    radius=152,
    fill="#c9f45a",
)

center_x = size // 2
top_y = 294
bottom_y = 730
half_width = 220
mid_y = 430

top = (center_x, top_y)
left = (center_x - half_width, mid_y)
right = (center_x + half_width, mid_y)
middle = (center_x, 568)
bottom = (center_x, bottom_y)

stroke = 38
draw.line([left, top, right], fill="#15210d", width=stroke, joint="curve")
draw.line([left, bottom, right], fill="#15210d", width=stroke, joint="curve")
draw.line([middle, top], fill="#15210d", width=stroke)
draw.line([middle, right], fill="#15210d", width=stroke)
draw.line([middle, bottom], fill="#15210d", width=stroke)

image.resize((512, 512), Image.Resampling.LANCZOS).save(
    Path(__file__).with_name("icon.png")
)
image.save(
    Path(__file__).with_name("icon.ico"),
    sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
)

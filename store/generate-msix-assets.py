from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


STORE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = STORE_DIR.parent
ASSET_DIR = PROJECT_ROOT / "build" / "appx"
ASSET_DIR.mkdir(parents=True, exist_ok=True)

icon = Image.open(PROJECT_ROOT / "assets" / "icon.png").convert("RGBA")
background = "#0b1216"
accent = "#c9f45a"


def square(size: int, path: str, padding_ratio: float = 0.12) -> None:
    canvas = Image.new("RGBA", (size, size), background)
    inner_size = round(size * (1 - padding_ratio * 2))
    resized = icon.resize((inner_size, inner_size), Image.Resampling.LANCZOS)
    offset = (size - inner_size) // 2
    canvas.alpha_composite(resized, (offset, offset))
    canvas.save(ASSET_DIR / path)


square(50, "StoreLogo.png", 0.1)
square(44, "Square44x44Logo.png", 0.04)
square(150, "Square150x150Logo.png", 0.1)
square(310, "LargeTile.png", 0.12)
square(71, "SmallTile.png", 0.05)

wide = Image.new("RGBA", (310, 150), background)
wide_icon = icon.resize((108, 108), Image.Resampling.LANCZOS)
wide.alpha_composite(wide_icon, (24, 21))
wide_draw = ImageDraw.Draw(wide)
font_path = Path(r"C:\Windows\Fonts\msyh.ttc")
font = ImageFont.truetype(str(font_path), 31) if font_path.exists() else ImageFont.load_default()
wide_draw.text((145, 45), "Fitwise", fill=accent, font=font)
small_font = ImageFont.truetype(str(font_path), 16) if font_path.exists() else ImageFont.load_default()
wide_draw.text((146, 82), "装箱优化器", fill="#edf4f2", font=small_font)
wide.save(ASSET_DIR / "Wide310x150Logo.png")

splash = Image.new("RGBA", (620, 300), background)
splash_icon = icon.resize((150, 150), Image.Resampling.LANCZOS)
splash.alpha_composite(splash_icon, (235, 42))
splash_draw = ImageDraw.Draw(splash)
splash_font = ImageFont.truetype(str(font_path), 31) if font_path.exists() else ImageFont.load_default()
splash_draw.text((235, 207), "Fitwise 装箱优化器", fill=accent, font=splash_font)
splash.save(ASSET_DIR / "SplashScreen.png")

badge = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
badge_icon = icon.resize((24, 24), Image.Resampling.LANCZOS)
badge.alpha_composite(badge_icon)
badge.save(ASSET_DIR / "BadgeLogo.png")

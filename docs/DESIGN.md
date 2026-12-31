# Xera web design notes

Every UI change on the web must follow [the UI/UX laws](UX-LAWS.md) and pass its checklist.

## Web direction (from product feedback)
- White page background; solid white nav bars.
- Square card edges, small gaps, smaller fonts.
- No gradients and no grid-line backgrounds on web cards.
- Brand colours (Xera): deep blue `#0B2E59` (`ink`: text, dark panels), mid blue `#1F5FA8` (`brand-600`: links, selected chips, badges, focus), light blue `#7FB3E6` (`brand-300`), warm yellow `#F5B82E` (`accent-500`), beige `#F3EBDD` (`beige`), sage `#A9BBA0` (`sage`).
- Warm yellow (`.btn`, `accent-500`) is the single primary action per screen (law 10), always with deep-blue text: white on yellow fails contrast. Beige and sage are for status pills, with deep-blue text.

The mobile app has its own look (rounded cards, soft gradients on avatars and banners): see [mobile/DESIGN.md](../mobile/DESIGN.md).
Both follow the same laws.

## Logo

The Xera logo is an X stacked from nine building blocks (the middle keystone is warm yellow) joined to a hand-drawn "era" in deep blue (white on dark backgrounds). The source drawing is `docs/brand/logo-concepts/xera-blocks.svg`; the web draws it inline (`Logo` in `src/components/ui.tsx`) and the app uses the same shapes (`mobile/src/components/ui/logo.tsx`). The app icon, splash and favicon are the block X on deep blue: regenerate them with `python3 -I docs/brand/make-icons.py`.

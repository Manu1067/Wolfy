import type { CSSProperties } from 'react'

interface StickerSlot {
  src: string
  animClass: 'wolfy-float-a' | 'wolfy-float-b' | 'wolfy-float-c'
  style: CSSProperties
}

/**
 * Playful mirrored zigzag columns (6 unique 56×56px 3D food illustrations per side).
 * Both columns share the exact authentication card wrapper height (inset-y-0 py-1),
 * guaranteeing identical top & bottom start/end positions and equal vertical spacing.
 * Alternating A / B horizontal offsets create the lively zigzag pattern without
 * overlapping the Back to Home link, the auth card, or the FOXY launcher.
 */
const LEFT_COLUMN: StickerSlot[] = [
  { src: '/stickers/pizza.png', animClass: 'wolfy-float-a', style: { animationDuration: '9.4s', animationDelay: '-1.4s' } },
  { src: '/stickers/ramen.png', animClass: 'wolfy-float-b', style: { animationDuration: '11.0s', animationDelay: '-4.2s' } },
  { src: '/stickers/burger.png', animClass: 'wolfy-float-c', style: { animationDuration: '10.2s', animationDelay: '-2.6s' } },
  { src: '/stickers/dumplings.png', animClass: 'wolfy-float-b', style: { animationDuration: '8.4s', animationDelay: '-0.9s' } },
  { src: '/stickers/doughnut.png', animClass: 'wolfy-float-c', style: { animationDuration: '11.6s', animationDelay: '-5.8s' } },
  { src: '/stickers/chicken.png', animClass: 'wolfy-float-a', style: { animationDuration: '9.4s', animationDelay: '-3.4s' } },
]

const RIGHT_COLUMN: StickerSlot[] = [
  { src: '/stickers/fries.png', animClass: 'wolfy-float-a', style: { animationDuration: '9.4s', animationDelay: '-1.4s' } },
  { src: '/stickers/milkshake.png', animClass: 'wolfy-float-c', style: { animationDuration: '11.0s', animationDelay: '-5.0s' } },
  { src: '/stickers/waffle.png', animClass: 'wolfy-float-b', style: { animationDuration: '10.2s', animationDelay: '-1.8s' } },
  { src: '/stickers/cupcake.png', animClass: 'wolfy-float-c', style: { animationDuration: '8.4s', animationDelay: '-3.6s' } },
  { src: '/stickers/cake.png', animClass: 'wolfy-float-b', style: { animationDuration: '11.6s', animationDelay: '-0.6s' } },
  { src: '/stickers/icecream.png', animClass: 'wolfy-float-a', style: { animationDuration: '9.4s', animationDelay: '-3.4s' } },
]

const UNIFORM_SHADOW = 'drop-shadow(0 10px 18px rgba(23, 35, 61, 0.15))'

function StickerColumn({ items, side }: { items: StickerSlot[]; side: 'left' | 'right' }) {
  const posClass =
    side === 'left'
      ? 'left-1 lg:left-3 xl:left-4 2xl:left-10'
      : 'right-1 lg:right-3 xl:right-4 2xl:right-10'

  return (
    <div
      className={`hidden md:flex absolute inset-y-0 ${posClass} flex-col justify-between py-1`}
    >
      {items.map((item, idx) => {
        const isOffsetB = idx % 2 === 1
        // Alternating horizontal zigzag offset (Position A = outer, Position B = inward)
        // Applied on the outer wrapper so the inner CSS float transform never fights it
        const zigzagClass = isOffsetB
          ? side === 'left'
            ? 'xl:translate-x-9 2xl:translate-x-14'
            : 'xl:-translate-x-9 2xl:-translate-x-14'
          : 'translate-x-0'
        const hideOnTablet = idx === 2 || idx === 3 ? 'md:hidden xl:flex' : 'flex'

        return (
          <div key={item.src} className={`${hideOnTablet} ${zigzagClass}`}>
            <div
              className={`flex h-[56px] w-[56px] shrink-0 items-center justify-center ${item.animClass}`}
              style={{ ...item.style, opacity: 0.96, filter: UNIFORM_SHADOW }}
            >
              <img
                src={item.src}
                alt=""
                width={56}
                height={56}
                loading="eager"
                decoding="async"
                draggable={false}
                className="h-full w-full object-contain object-center"
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function FoodEmojiBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 select-none"
    >
      <StickerColumn items={LEFT_COLUMN} side="left" />
      <StickerColumn items={RIGHT_COLUMN} side="right" />
    </div>
  )
}

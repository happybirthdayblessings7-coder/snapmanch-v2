interface AvatarProps {
  name: string;
  color: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  ring?: boolean;
  imgUrl?: string | null;
}

const sizeMap = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-lg',
  xl: 'w-20 h-20 text-2xl',
};

const isHex = (color: string) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color.trim());

export default function Avatar({ name, color, size = 'md', ring = false, imgUrl }: AvatarProps) {
  const initial = name?.charAt(0).toUpperCase() || '?';
  const bg = isHex(color)
    ? { backgroundColor: color.trim(), backgroundImage: 'none' }
    : undefined;
  const inner = imgUrl ? (
    <img
      src={imgUrl}
      alt={name}
      className={`${sizeMap[size]} rounded-full object-cover flex items-center justify-center shrink-0`}
    />
  ) : (
    <div
      className={`${sizeMap[size]} rounded-full bg-gradient-to-tr ${isHex(color) ? '' : color} flex items-center justify-center font-bold text-white select-none shrink-0`}
      style={bg}
    >
      {initial}
    </div>
  );
  if (!ring) return inner;
  return (
    <div className="p-[2.5px] rounded-full bg-gradient-to-tr from-teal-600 via-emerald-600 to-amber-500">
      <div className="p-[2px] bg-white rounded-full">{inner}</div>
    </div>
  );
}

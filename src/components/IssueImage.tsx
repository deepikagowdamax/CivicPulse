import { useState } from 'react';
import { Droplets, Footprints, Lightbulb, Trash2, Wrench, AlertCircle } from 'lucide-react';
import { CATEGORY_CONFIG, type GrievanceCategory, type PhotoKey } from '../types/grievance';

interface IssueImageProps {
  category: GrievanceCategory;
  photoKey: PhotoKey;
  alt: string;
  className?: string;
}

const PHOTO_MAP: Record<Exclude<PhotoKey, 'none'>, string> = {
  pothole: '/assets/aistudio/IMG_20261230_132758_7c2cb205.jpg',
  streetlight: '/src/assets/images/issue_streetlight_night_1798189438960.jpg',
  drainage: '/assets/aistudio/IMG-20261230-WA0008_9b966f56.jpg',
  waste: '/assets/aistudio/IMG-20261230-WA0010_336f3504.jpg',
};

export function IssueImage({ category, photoKey, alt, className = 'w-full h-44 object-cover' }: IssueImageProps) {
  const [failed, setFailed] = useState(false);
  const src = photoKey !== 'none' ? PHOTO_MAP[photoKey] : null;
  const cat = CATEGORY_CONFIG[category];

  const Icon =
    category === 'pothole'
      ? AlertCircle
      : category === 'streetlight'
        ? Lightbulb
        : category === 'drainage'
          ? Droplets
          : category === 'waste'
            ? Trash2
            : category === 'water'
              ? Wrench
              : Footprints;

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 text-slate-500 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Icon className="w-7 h-7 mb-2 text-slate-400" strokeWidth={1.6} aria-hidden="true" />
        <span className="text-xs font-medium text-slate-600">{cat.label}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

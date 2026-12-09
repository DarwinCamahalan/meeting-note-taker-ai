import Image from 'next/image';
import { SITE } from '@/lib/config/site';
import appIcon from './assets/assistme-icon.png';

/** Brand wordmark: the desktop app's own icon beside the product name. */
export function Wordmark({ size = 28 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
      <Image
        src={appIcon}
        alt=""
        width={size}
        height={size}
        priority
        className="rounded-[22%] shadow-[0_4px_14px] shadow-cue-600/40"
      />
      {SITE.name}
    </span>
  );
}

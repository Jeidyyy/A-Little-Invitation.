import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Heart } from 'lucide-react';

interface IllustrationFrameProps {
  src: string;
  alt: string;
  variantKey: string;
}

export const IllustrationFrame: React.FC<IllustrationFrameProps> = ({
  src,
  alt,
  variantKey,
}) => {
  const [hasError, setHasError] = useState(false);

  return (
    <div className="relative mx-auto w-44 h-44 sm:w-52 sm:h-52 rounded-2xl overflow-hidden bg-[#FFF5F8] border border-rose-200/70 shadow-sm flex items-center justify-center">
      <AnimatePresence mode="wait">
        {!hasError ? (
          <motion.img
            key={variantKey}
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setHasError(true)}
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="w-full h-full object-cover"
          />
        ) : (
          <motion.div
            key="fallback"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center gap-2 p-6 text-rose-400"
          >
            <Heart className="w-12 h-12 fill-rose-200 stroke-rose-400" strokeWidth={1.5} />
            <span className="text-xs font-medium text-rose-500 text-center">
              Made with love
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

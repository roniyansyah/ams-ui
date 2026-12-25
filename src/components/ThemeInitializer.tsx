'use client';

import { useEffect } from 'react';
import { useThemeStore } from '@/store/useThemeStore';

export function ThemeInitializer() {
  useEffect(() => {
    const initialize = async () => {
      const state = useThemeStore.getState();

      // Step 1: Apply cached palette immediately (zero flash even if pre-paint script was absent)
      if (state.palette) {
        state.applyPaletteToDom(state.palette);
      } else {
        state.applyDefaultsFromCss();
      }

      // Step 2: Revalidate active palette silently against API
      await state.fetchActivePalette();
    };

    void initialize();
  }, []);

  return null;
}

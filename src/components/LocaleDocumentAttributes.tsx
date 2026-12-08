'use client';

import { useEffect } from 'react';

interface LocaleDocumentAttributesProps {
  locale: string;
  fontClassName: string;
}

export default function LocaleDocumentAttributes({
  locale,
  fontClassName,
}: LocaleDocumentAttributesProps) {
  useEffect(() => {
    const root = document.documentElement;
    root.lang = locale;
    root.dir = 'ltr';

    for (const className of fontClassName.split(/\s+/)) {
      if (className) {
        root.classList.add(className);
      }
    }

    return () => {
      root.lang = 'en';
      root.dir = 'ltr';

      for (const className of fontClassName.split(/\s+/)) {
        if (className) {
          root.classList.remove(className);
        }
      }
    };
  }, [fontClassName, locale]);

  return null;
}

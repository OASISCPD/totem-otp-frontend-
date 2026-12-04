import { useEffect } from "react";

interface UseImagePreloadOptions {
  eager?: boolean;
}

export function useImagePreload(
  src: string,
  { eager = false }: UseImagePreloadOptions = {},
) {
  useEffect(() => {
    const image = new Image();
    image.decoding = "sync";
    if (eager) {
      image.loading = "eager";
    }
    image.src = src;
  }, [eager, src]);
}

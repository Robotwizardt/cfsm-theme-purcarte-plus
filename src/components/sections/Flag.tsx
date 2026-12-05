import * as React from "react";
import { Box } from "@radix-ui/themes";
import { useLocale } from "@/config/hooks";
import { getBackendAssetUrl } from "@/utils/cfsmConfig";
import { resolveRegionCode } from "@/utils";

interface FlagProps {
  flag: string;
  size?: string;
  apiIndex?: number;
}

const Flag = React.memo(({ flag, size, apiIndex = 0 }: FlagProps) => {
  const { t } = useLocale();
  const resolvedCode = resolveRegionCode(flag);

  const normalizedFileCode =
    resolvedCode === "TW" ? "cn" : resolvedCode.toLowerCase();
  const imgSrc = getBackendAssetUrl(`flags/${normalizedFileCode}.svg`, apiIndex);
  const fallbackSrc = getBackendAssetUrl("flags/un.svg", apiIndex);
  const altText = t("node.flagAlt", { code: resolvedCode });

  return (
    <Box
      as="span"
      className={`self-center flex-shrink-0 inline-flex items-center ${
        size ? `w-${size} h-${size}` : "w-6 h-6"
      }`}
      aria-label={altText}>
      <img
        src={imgSrc}
        alt={altText}
        style={{ width: "100%", height: "100%", objectFit: "contain" }}
        loading="lazy"
        onError={(e) => {
          const img = e.currentTarget;
          if (img.dataset.fallbackApplied === "1") return;
          img.dataset.fallbackApplied = "1";
          img.src = fallbackSrc;
        }}
      />
    </Box>
  );
});

// 确保 displayName 以便在 React DevTools 中识别
Flag.displayName = "Flag";

export default Flag;

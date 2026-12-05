import * as React from "react";
import { Box } from "@radix-ui/themes";
import { useLocale } from "@/config/hooks";
import { getBackendAssetUrl } from "@/utils/cfsmConfig";

interface FlagProps {
  flag: string;
  size?: string;
  apiIndex?: number;
}

/**
 * 算法：将由两个区域指示符符号组成的 emoji 转换为对应的两字母国家代码。
 * 例如：🇸🇬 (由两个区域指示符组成) -> SG
 * @param emoji 输入的 emoji 字符串
 * @returns 转换后的两字母国家代码（例如 "SG"），如果不是有效的旗帜 emoji 则返回 null。
 */
const getCountryCodeFromFlagEmoji = (emoji: string): string | null => {
  // 使用 Array.from() 来正确处理 Unicode 代理对，将 emoji 字符串拆分为逻辑上的字符数组。
  // 对于一个国家旗帜 emoji，chars 数组的长度将是 2 (每个元素是一个区域指示符字符)。
  const chars = Array.from(emoji);

  // 国家旗帜 emoji 应该由且仅由两个区域指示符字符组成
  if (chars.length !== 2) {
    return null;
  }

  // 获取两个区域指示符字符的 Unicode 码点
  const codePoint1 = chars[0].codePointAt(0)!;
  const codePoint2 = chars[1].codePointAt(0)!;

  // 区域指示符符号的 Unicode 范围是从 U+1F1E6 (🇦) 到 U+1F1FF (🇿)
  const REGIONAL_INDICATOR_START = 0x1f1e6; // 🇦 的 Unicode 码点
  const ASCII_ALPHA_START = 0x41; // A 的 ASCII 码点

  // 检查两个码点是否都在区域指示符范围内
  if (
    codePoint1 >= REGIONAL_INDICATOR_START &&
    codePoint1 <= 0x1f1ff &&
    codePoint2 >= REGIONAL_INDICATOR_START &&
    codePoint2 <= 0x1f1ff
  ) {
    // 算法转换：通过计算与 'A' 对应的区域指示符的偏移量，将区域指示符码点转换回对应的 ASCII 字母码点
    const letter1 = String.fromCodePoint(
      codePoint1 - REGIONAL_INDICATOR_START + ASCII_ALPHA_START
    );
    const letter2 = String.fromCodePoint(
      codePoint2 - REGIONAL_INDICATOR_START + ASCII_ALPHA_START
    );
    return `${letter1}${letter2}`;
  }

  return null;
};

const Flag = React.memo(({ flag, size, apiIndex = 0 }: FlagProps) => {
  const { t } = useLocale();
  let resolvedCode: string;

  const countryCodeFromEmoji = flag ? getCountryCodeFromFlagEmoji(flag) : null;

  if (countryCodeFromEmoji) {
    resolvedCode = countryCodeFromEmoji;
  } else if (flag && flag.length === 2 && /^[a-zA-Z]{2}$/.test(flag)) {
    resolvedCode = flag.toUpperCase();
  } else if (flag === "🇺🇳" || flag === "🌐") {
    resolvedCode = "UN";
  } else {
    resolvedCode = "UN";
  }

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

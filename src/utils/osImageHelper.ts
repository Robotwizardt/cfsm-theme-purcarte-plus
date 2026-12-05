import { getBackendAssetUrl } from "@/utils/cfsmConfig";

/**
 * OS Image Helper - Maps OS strings to CF-Server-Monitor `/os-icons/*` assets
 */

interface OSConfig {
  name: string;
  image: string;
  keywords: string[];
}

const osConfigs: OSConfig[] = [
  {
    name: "AlmaLinux",
    image: "os-alma.svg",
    keywords: ["alma", "almalinux"],
  },
  {
    name: "Alpine Linux",
    image: "os-alpine.webp",
    keywords: ["alpine", "alpine linux"],
  },
  {
    name: "CentOS",
    image: "os-centos.svg",
    keywords: ["centos", "cent os"],
  },
  {
    name: "Debian",
    image: "os-debian.svg",
    keywords: ["debian", "debian gnu/linux", "deb"],
  },
  {
    name: "Ubuntu",
    image: "os-ubuntu.svg",
    keywords: ["ubuntu", "elementary"],
  },
  {
    name: "macOS",
    image: "os-macos.svg",
    keywords: ["macos", "mac os", "darwin", "os x"],
  },
  {
    name: "Windows",
    image: "os-windows.svg",
    keywords: ["windows", "win32", "win64", "win10", "win11", "win server", "microsoft", "ms"],
  },
  {
    name: "Arch Linux",
    image: "os-arch.svg",
    keywords: ["arch", "archlinux", "arch linux"],
  },
  {
    name: "Kali Linux",
    image: "os-kail.svg",
    keywords: ["kail", "kali", "kali linux"],
  },
  {
    name: "iStoreOS",
    image: "os-istore.png",
    keywords: ["istore", "istoreos", "istore os"],
  },
  {
    name: "OpenWrt",
    image: "os-openwrt.svg",
    keywords: ["openwrt", "open wrt", "open-wrt", "qwrt", "kwrt"],
  },
  {
    name: "ImmortalWrt",
    image: "os-openwrt.svg",
    keywords: ["immortalwrt", "immortal", "emmortal"],
  },
  {
    name: "NixOS",
    image: "os-nix.svg",
    keywords: ["nixos", "nix os", "nix"],
  },
  {
    name: "Rocky Linux",
    image: "os-rocky.svg",
    keywords: ["rocky", "rocky linux"],
  },
  {
    name: "Fedora",
    image: "os-fedora.svg",
    keywords: ["fedora"],
  },
  {
    name: "openSUSE",
    image: "os-openSUSE.svg",
    keywords: ["opensuse", "open suse", "suse"],
  },
  {
    name: "Gentoo",
    image: "os-gentoo.svg",
    keywords: ["gentoo"],
  },
  {
    name: "Red Hat",
    image: "os-redhat.svg",
    keywords: ["redhat", "rhel", "red hat"],
  },
  {
    name: "Linux Mint",
    image: "os-mint.svg",
    keywords: ["mint", "linux mint"],
  },
  {
    name: "Manjaro",
    image: "os-manjaro-.svg",
    keywords: ["manjaro"],
  },
  {
    name: "Armbian",
    image: "os-armbian.png",
    keywords: ["armbox", "armbian"],
  },
  {
    name: "Synology DSM",
    image: "os-synology.ico",
    keywords: ["synology", "dsm", "synology dsm"],
  },
  {
    name: "Proxmox VE",
    image: "os-proxmox.ico",
    keywords: ["proxmox", "proxmox ve", "pve"],
  },
  {
    name: "Alibaba Cloud Linux",
    image: "os-alibaba.svg",
    keywords: ["alibaba", "aliyun", "alinux", "anolis", "openanolis", "阿里", "龙蜥"],
  },
  {
    name: "OpenCloudOS",
    image: "os-opencloud.svg",
    keywords: ["opencloud", "opencloudos", "opencloud os"],
  },
  {
    name: "Oracle Linux",
    image: "os-oracle.svg",
    keywords: ["oracle", "oracle linux"],
  },
  {
    name: "FreeBSD",
    image: "os-unknown.svg",
    keywords: ["freebsd", "bsd"],
  },
];

const defaultOSConfig: OSConfig = {
  name: "Unknown",
  image: "os-unknown.svg",
  keywords: ["unknown"],
};

function findOSConfig(osString: string): OSConfig {
  if (!osString) {
    return defaultOSConfig;
  }

  const normalizedInput = osString.toLowerCase().trim();
  for (const config of osConfigs) {
    for (const keyword of config.keywords) {
      if (normalizedInput.includes(keyword)) {
        return config;
      }
    }
  }

  return defaultOSConfig;
}

export function getOSImage(osString: string, apiIndex = 0): string {
  return getBackendAssetUrl(`os-icons/${findOSConfig(osString).image}`, apiIndex);
}

export function getAllOSImages(apiIndex = 0): Record<string, string> {
  const imageMap: Record<string, string> = {};

  osConfigs.forEach((config) => {
    const key = config.keywords[0];
    imageMap[key] = getBackendAssetUrl(`os-icons/${config.image}`, apiIndex);
  });

  imageMap.unknown = getBackendAssetUrl(`os-icons/${defaultOSConfig.image}`, apiIndex);
  return imageMap;
}

export function getOSName(osString: string): string {
  const config = findOSConfig(osString);
  if (config !== defaultOSConfig) {
    return config.name;
  }

  if (!osString) {
    return "Unknown";
  }

  const parts = osString.trim().split(/[\s/]/);
  return parts[0] || "Unknown";
}

export function isSupportedOS(osString: string): boolean {
  if (!osString) return false;
  return findOSConfig(osString) !== defaultOSConfig;
}

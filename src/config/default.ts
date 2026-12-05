export const DEFAULT_FREE_TAG = "白嫖中";

export interface ConfigOptions {
  isShowConfigEditButtonInLogined: boolean;
  enableLocalStorage: boolean;
  mainWidth: number;
  backgroundMode: BackgroundMode;
  backgroundImage: string;
  backgroundImageMobile: string;
  solidColorBackground: string;
  videoBackgroundUrl: string;
  videoBackgroundUrlMobile: string;
  backgroundAlignment: string;
  enableBlur: boolean;
  blurValue: number;
  blurBackgroundColor: string;
  enableTransparentTags: boolean;
  tagDefaultColorList: string;
  freeTag: string;
  selectThemeColor: ColorType;
  selectedDefaultAppearance: AppearanceType;
  selectedHeaderStyle: HeaderStyle;
  enableLogo: boolean;
  logoUrl: string;
  logoShape: LogoShapeType;
  enableTitle: boolean;
  titleText: string;
  enableSearchButton: boolean;
  enableAdvancedSearch: boolean;
  enableAdminButton: boolean;
  enableViewModeSwitcher: boolean;
  enableThemeColorSwitcher: boolean;
  enableLanguageSwitcher: boolean;
  enableStatsBar: boolean;
  enableSortControl: boolean;
  statusCardsVisibility: string;
  isShowStatsInHeader: boolean;
  enableGroupedBar: boolean;
  mergeGroupsWithStats: boolean;
  defaultSelectedGroup: string;
  isOfflineNodesBehind: boolean;
  selectedDefaultView: ViewModeType;
  selectMobileDefaultView: ViewModeType;
  enableSwap: boolean;
  isShowHWBarInCard: boolean;
  isShowValueUnderProgressBar: boolean;
  selectTrafficProgressStyle: "circular" | "linear";
  enableListItemProgressBar: boolean;
  gridExpiredAtDisplay: DisplayMode;
  gridUptimeDisplay: DisplayMode;
  tableExpiredAtDisplay: DisplayMode;
  tableUptimeDisplay: DisplayMode;
  compactExpiredAtDisplay: DisplayMode;
  compactUptimeDisplay: DisplayMode;
  selectedFooterStyle: FooterStyle;
  hideFooterOriginal: boolean;
  enableServerUptime: boolean;
  serverStartTime: string;
  serverUptimeTemplate: string;
  footerCustomContent: string;
  enableInstanceDetail: boolean;
  enablePingChart: boolean;
  enableCutPeak: boolean;
  enableConnectBreaks: boolean;
  pingChartTimeInPreview: number;
  pingChartMaxPoints: number;
  monitorNodeSortMode: MonitorNodeSortMode;
  monitorNodeCustomOrder: string;
  enableWelcomeBubble: boolean;
  welcomeBubbleSiteName: string;
  welcomeBubbleLogoUrl: string;
  welcomeBubbleLogoShape: LogoShapeType;
  enableFinanceWidget: boolean;
  enableEarthGlobe: boolean;
  earthGlobeLogoUrl: string;
  earthGlobeLogoShape: LogoShapeType;
  earthLightBgImage: string;
  earthDarkBgImage: string;
  earthLightGlobeImage: string;
  earthDarkGlobeImage: string;
  enableSoloPlay: boolean;
  enableScrollHelpers: boolean;
  enableAnnouncement: boolean;
  announcementLogoUrl: string;
  announcementLogoShape: LogoShapeType;
  announcementTitle: string;
  announcementContent: string;
  enableProtection: boolean;
  protectionLogoUrl: string;
  protectionLogoShape: LogoShapeType;
  customTexts: string;
}

export const DEFAULT_CONFIG: ConfigOptions = {
  isShowConfigEditButtonInLogined: true,
  enableLocalStorage: true,
  mainWidth: 85,
  backgroundMode: "image",
  backgroundImage: "./assets/default-background-image.jpg",
  backgroundImageMobile: "",
  solidColorBackground: "",
  videoBackgroundUrl: "./assets/LanternRivers_1080p15fps2Mbps3s.mp4",
  videoBackgroundUrlMobile: "",
  backgroundAlignment: "cover,top",
  enableBlur: true,
  blurValue: 5,
  blurBackgroundColor: "rgba(255, 255, 255, 0.5)|rgba(0, 0, 0, 0.5)",
  enableTransparentTags: true,
  tagDefaultColorList:
    "lime,cyan,pink,crimson,iris,violet,plum,indigo,blue,jade,mint,grass,teal,sky,red,ruby,tomato,orange,amber,yellow,green,purple,gold,bronze,brown,gray,mauve,slate",
  freeTag: DEFAULT_FREE_TAG,
  selectThemeColor: "violet",
  selectedDefaultAppearance: "system",
  selectedHeaderStyle: "fixed",
  enableLogo: true,
  logoUrl: "./assets/logo.png",
  logoShape: "circle",
  enableTitle: true,
  titleText: "",
  enableSearchButton: true,
  enableAdvancedSearch: true,
  enableAdminButton: true,
  enableViewModeSwitcher: true,
  enableThemeColorSwitcher: true,
  enableLanguageSwitcher: true,
  enableStatsBar: true,
  enableSortControl: true,
  statusCardsVisibility:
    "currentTime:true,currentOnline:true,regionOverview:true,trafficOverview:true,networkSpeed:true,assetValue:true,monthlyExpense:true",
  isShowStatsInHeader: false,
  enableGroupedBar: true,
  mergeGroupsWithStats: false,
  defaultSelectedGroup: "",
  isOfflineNodesBehind: false,
  selectedDefaultView: "grid",
  selectMobileDefaultView: "grid",
  enableSwap: true,
  isShowHWBarInCard: true,
  isShowValueUnderProgressBar: true,
  selectTrafficProgressStyle: "circular",
  enableListItemProgressBar: true,
  gridExpiredAtDisplay: "hideUnset",
  gridUptimeDisplay: "hideUnset",
  tableExpiredAtDisplay: "hideUnset",
  tableUptimeDisplay: "hideUnset",
  compactExpiredAtDisplay: "hideUnset",
  compactUptimeDisplay: "hideUnset",
  selectedFooterStyle: "followContent",
  hideFooterOriginal: false,
  enableServerUptime: false,
  serverStartTime: "",
  serverUptimeTemplate: "已稳定运行 {days} 天 {hours} 小时 {minutes} 分钟 {seconds} 秒",
  footerCustomContent: "",
  enableInstanceDetail: true,
  enablePingChart: true,
  enableCutPeak: false,
  enableConnectBreaks: true,
  pingChartTimeInPreview: 1,
  pingChartMaxPoints: 0,
  monitorNodeSortMode: "weight_asc",
  monitorNodeCustomOrder: "",
  enableWelcomeBubble: true,
  welcomeBubbleSiteName: "",
  welcomeBubbleLogoUrl: "./assets/logo.png",
  welcomeBubbleLogoShape: "circle",
  enableFinanceWidget: true,
  enableEarthGlobe: true,
  earthGlobeLogoUrl: "./assets/logo.png",
  earthGlobeLogoShape: "circle",
  earthLightBgImage: "",
  earthDarkBgImage: "//upload.wikimedia.org/wikipedia/commons/6/60/ESO_-_Milky_Way.jpg",
  earthLightGlobeImage: "//upload.wikimedia.org/wikipedia/commons/0/04/Solarsystemscope_texture_8k_earth_daymap.jpg",
  earthDarkGlobeImage: "//upload.wikimedia.org/wikipedia/commons/b/b3/Solarsystemscope_texture_8k_earth_nightmap.jpg",
  enableSoloPlay: false,
  enableScrollHelpers: true,
  enableAnnouncement: false,
  announcementLogoUrl: "./assets/logo.png",
  announcementLogoShape: "circle",
  announcementTitle: "温馨提示",
  announcementContent: "",
  enableProtection: false,
  protectionLogoUrl: "./assets/logo.png",
  protectionLogoShape: "circle",
  customTexts: "",
};

export type ColorType =
  | "ruby"
  | "gray"
  | "gold"
  | "bronze"
  | "brown"
  | "yellow"
  | "amber"
  | "orange"
  | "tomato"
  | "red"
  | "crimson"
  | "pink"
  | "plum"
  | "purple"
  | "violet"
  | "iris"
  | "indigo"
  | "blue"
  | "cyan"
  | "teal"
  | "jade"
  | "green"
  | "grass"
  | "lime"
  | "mint"
  | "sky";

export const allColors: ColorType[] = [
  "ruby",
  "gray",
  "gold",
  "bronze",
  "brown",
  "yellow",
  "amber",
  "orange",
  "tomato",
  "red",
  "crimson",
  "pink",
  "plum",
  "purple",
  "violet",
  "iris",
  "indigo",
  "blue",
  "cyan",
  "teal",
  "jade",
  "green",
  "grass",
  "lime",
  "mint",
  "sky",
];

export type AppearanceType = "light" | "dark" | "system";
export const allAppearance: AppearanceType[] = ["light", "dark", "system"];

export type ViewModeType = "grid" | "table" | "compact";
export const allViewModes: ViewModeType[] = ["grid", "table", "compact"];

export type SiteStatus =
  | "public"
  | "private-unauthenticated"
  | "private-authenticated"
  | "authenticated";

export type HeaderStyle = "fixed" | "levitation";
export type FooterStyle = "fixed" | "levitation" | "followContent" | "hidden";
export type DisplayMode = "show" | "hideAll" | "hideUnset";
export type BackgroundMode = "solidColor" | "image" | "video";
export type MonitorNodeSortMode =
  | "name_asc"
  | "name_desc"
  | "id_asc"
  | "id_desc"
  | "weight_asc"
  | "weight_desc"
  | "target_asc"
  | "target_desc"
  | "type_asc"
  | "type_desc"
  | "custom";
export type LogoShapeType = "circle" | "original";

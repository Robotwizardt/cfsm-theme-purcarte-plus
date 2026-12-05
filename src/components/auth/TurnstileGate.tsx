import { useEffect, useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { setTurnstileToken } from "@/services/cfsmHttp";
import { ShieldCheck, RefreshCw } from "lucide-react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback?: (token: string) => void;
          "error-callback"?: () => void;
          "expired-callback"?: () => void;
          theme?: "light" | "dark" | "auto";
        }
      ) => string;
      reset?: (widgetId?: string) => void;
      remove?: (widgetId?: string) => void;
    };
  }
}

const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let scriptLoadPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (typeof window !== "undefined" && window.turnstile) {
    return Promise.resolve();
  }
  if (scriptLoadPromise) return scriptLoadPromise;
  scriptLoadPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = (err) => {
      scriptLoadPromise = null;
      reject(err);
    };
    document.head.appendChild(script);
  });
  return scriptLoadPromise;
}

interface TurnstileGateProps {
  siteKey: string;
  title?: string;
  onVerified: () => Promise<void>;
}

export function TurnstileGate({ siteKey, title, onVerified }: TurnstileGateProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "verifying" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const renderWidget = async () => {
    if (!siteKey) {
      setStatus("error");
      setErrorMsg("Turnstile site key is missing");
      return;
    }
    setStatus("loading");
    setErrorMsg("");
    try {
      await loadTurnstileScript();
      if (!containerRef.current || !window.turnstile) {
        setStatus("error");
        setErrorMsg("Turnstile failed to initialize");
        return;
      }
      if (widgetIdRef.current && window.turnstile.remove) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore
        }
      }
      containerRef.current.innerHTML = "";
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: "auto",
        callback: async (token: string) => {
          setStatus("verifying");
          setTurnstileToken(token);
          try {
            await onVerified();
          } catch (err) {
            setStatus("error");
            setErrorMsg((err as Error)?.message || "Verification failed");
          }
        },
        "error-callback": () => {
          setStatus("error");
          setErrorMsg("Turnstile verification error, please retry.");
        },
        "expired-callback": () => {
          setStatus("ready");
          setErrorMsg("Verification expired, please complete again.");
        },
      });
      setStatus("ready");
    } catch {
      setStatus("error");
      setErrorMsg("Failed to load Cloudflare Turnstile script.");
    }
  };

  useEffect(() => {
    renderWidget();
    return () => {
      if (widgetIdRef.current && window.turnstile?.remove) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteKey]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-md">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-(--accent-a3) text-primary">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <CardTitle>{title || "CF Server Monitor"}</CardTitle>
          <CardDescription>
            {status === "verifying"
              ? "正在验证凭证，请稍候..."
              : "请完成 Cloudflare Turnstile 人机验证以继续访问"}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4">
          <div ref={containerRef} className="min-h-[65px] flex items-center justify-center" />
          {errorMsg && (
            <div className="text-sm text-red-500 text-center">{errorMsg}</div>
          )}
          {status === "error" && (
            <Button variant="outline" size="sm" onClick={renderWidget}>
              <RefreshCw className="h-4 w-4 mr-2" />
              重新加载验证
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

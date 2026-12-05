import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Clock } from "lucide-react";

interface WsTimeoutModalProps {
  open: boolean;
  minutes: number;
  onContinue: () => void;
  onPause: () => void;
}

export function WsTimeoutModal({
  open,
  minutes,
  onContinue,
  onPause,
}: WsTimeoutModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            <CardTitle>实时连接已达到时长上限</CardTitle>
          </div>
          <CardDescription>
            当前实时 WebSocket 连接已持续 {minutes} 分钟并自动断开，以节省 Cloudflare Durable Objects 额度。
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-secondary-foreground">
          是否恢复实时数据推送？若选择暂停，页面将保持当前最后一次接收的数据。
        </CardContent>
        <CardFooter className="flex justify-end gap-2">
          <Button variant="outline" onClick={onPause}>
            保持暂停
          </Button>
          <Button onClick={onContinue}>继续实时连接</Button>
        </CardFooter>
      </Card>
    </div>
  );
}

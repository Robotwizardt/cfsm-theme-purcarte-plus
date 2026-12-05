import { Button } from "@/components/ui/button";
import { Palette } from "lucide-react";

interface EditButtonProps {
  onClick: () => void;
}

const EditButton = ({ onClick }: EditButtonProps) => {
  return (
    <Button
      onClick={onClick}
      variant="ghost"
      size="sm"
      className="h-7 w-7 p-0 rounded-lg border border-white/45 dark:border-white/12 bg-white/30 dark:bg-white/[0.06] hover:bg-white/45 dark:hover:bg-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
      <Palette className="h-3.5 w-3.5 text-primary" />
    </Button>
  );
};

export default EditButton;

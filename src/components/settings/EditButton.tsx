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
      className="h-7 w-7 p-0 rounded-lg border border-black/[0.06] dark:border-white/[0.10] bg-black/[0.03] dark:bg-white/[0.06] hover:bg-white/75 dark:hover:bg-white/[0.12]">
      <Palette className="h-3.5 w-3.5 text-primary" />
    </Button>
  );
};

export default EditButton;

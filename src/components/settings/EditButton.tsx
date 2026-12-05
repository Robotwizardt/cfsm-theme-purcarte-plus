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
      className="h-7 w-7 p-0 rounded-lg border border-(--gray-a4)/70 bg-(--gray-a2)/55 hover:bg-(--gray-a3)/80">
      <Palette className="h-3.5 w-3.5 text-primary" />
    </Button>
  );
};

export default EditButton;

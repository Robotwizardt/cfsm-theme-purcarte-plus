import { Button } from "@/components/ui/button";
import { Palette } from "lucide-react";

interface EditButtonProps {
  onClick: () => void;
}

const EditButton = ({ onClick }: EditButtonProps) => {
  return (
    <Button onClick={onClick} variant="ghost" size="icon">
      <Palette className="h-5 w-5" />
    </Button>
  );
};

export default EditButton;

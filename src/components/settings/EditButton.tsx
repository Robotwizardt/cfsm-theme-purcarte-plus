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
      className="h-[30px] w-[30px] p-0 rounded-[4px] cfsm-sub-glass hover:opacity-90">
      <Palette className="h-3.5 w-3.5 text-(--cfsm-cyan)" />
    </Button>
  );
};

export default EditButton;

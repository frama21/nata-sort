import { FolderOpen, Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"

import type { AddFolderFormProps } from "../types"

/**
 * Add folder: the field has its label, folder marker and error; the button is its neighbour (it is an action, so it
 * is not an icon inside the box) and lines up with the box, below the label.
 * @returns The new-folder field and its button.
 */
export const AddFolderForm = ({ name, error, onNameChange, onAdd }: AddFolderFormProps) => {
  const { t } = useTranslation()
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <Input
          id="new-folder-name"
          label={t("folder.add")}
          placeholder={t("folder.namePlaceholder")}
          prependInnerIcon={<FolderOpen />}
          value={name}
          error={error ?? undefined}
          onChange={e => onNameChange(e.target.value)}
          onKeyDown={e => {
            if (e.key === "Enter") {
              e.preventDefault()
              // Enter that confirms an IME candidate (CJK input) is not a submit; 229 covers Safari.
              if (e.nativeEvent.isComposing || e.keyCode === 229) return // NOSONAR: Safari reports a composition Enter only as keyCode 229, no standard field says so
              onAdd()
            }
          }}
        />
      </div>
      <Button icon className="mt-6" label={t("folder.addAria")} disabled={!name.trim()} onClick={onAdd}>
        <Plus />
      </Button>
    </div>
  )
}

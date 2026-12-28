import React, { type FormEvent } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Loader2, Plus } from 'lucide-react';

export interface RoleFormProps {
  newRoleName: string;
  setNewRoleName: (name: string) => void;
  createRole: () => void;
  isLoading: boolean;
}

export function RoleForm({ newRoleName, setNewRoleName, createRole, isLoading }: RoleFormProps) {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isLoading && newRoleName.trim()) {
      createRole();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-2">
      <div className="space-y-2">
        <Label htmlFor="role-name-input" className="text-sm font-medium">
          Nama Role
        </Label>
        <Input
          id="role-name-input"
          value={newRoleName}
          onChange={(e) => setNewRoleName(e.target.value)}
          placeholder="contoh: supervisor_cabang"
          autoFocus
          className="h-11 bg-background border-input text-foreground placeholder:text-muted-foreground sm:h-10"
        />
        <p className="text-[11px] text-muted-foreground">
          Gunakan huruf kecil tanpa spasi (pakai garis bawah `_`).
        </p>
      </div>
      <Button
        type="submit"
        disabled={isLoading || !newRoleName.trim()}
        className="w-full min-h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold sm:min-h-10"
      >
        {isLoading ? (
          <>
            <Loader2 className="mr-2 size-4 animate-spin" />
            Membuat Role...
          </>
        ) : (
          <>
            <Plus className="mr-2 size-4" />
            Buat Role Baru
          </>
        )}
      </Button>
    </form>
  );
}

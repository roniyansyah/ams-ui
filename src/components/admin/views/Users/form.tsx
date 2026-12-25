import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { apiClient } from '@/lib/api';

interface UserFormProps {
  initialData?: any;
  onSubmit: (data: any) => Promise<void>;
  onCancel: () => void;
  isLoading: boolean;
}

interface RoleOption {
  id: number;
  name: string;
  guard_name: string;
}

export function UserForm({ initialData, onSubmit, onCancel, isLoading }: UserFormProps) {
  const [name, setName] = useState(initialData?.name || '');
  const [email, setEmail] = useState(initialData?.email || '');
  const [password, setPassword] = useState('');
  const initialRole =
    initialData?.roles?.find((item: RoleOption) => item.guard_name === 'web') ??
    initialData?.roles?.[0];
  const [role, setRole] = useState(initialRole?.name || '');
  const [branchId, setBranchId] = useState<string>(initialData?.branch?.id?.toString() || 'none');

  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [isLoadingMetadata, setIsLoadingMetadata] = useState(true);

  useEffect(() => {
    let active = true;
    const loadMetadata = async () => {
      try {
        const [rolesRes, branchesRes] = await Promise.all([
          apiClient.admin.roles.list({ guard_name: 'web' }),
          apiClient.admin.branches.list()
        ]);
        if (active) {
          if (rolesRes.success && rolesRes.data) {
            const uniqueRoles = Array.from(
              new Map(
                (rolesRes.data as RoleOption[])
                  .filter((item) => item.guard_name === 'web')
                  .map((item) => [item.name, item])
              ).values()
            );
            setRoles(uniqueRoles);
          }
          if (branchesRes.success && branchesRes.data) {
            setBranches(branchesRes.data);
          }
        }
      } catch (err) {
        console.error('Failed to load roles or branches:', err);
      } finally {
        if (active) {
          setIsLoadingMetadata(false);
        }
      }
    };
    loadMetadata();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!role && roles.length > 0) {
      const defaultRole = roles.find(r => r.name === 'student') || roles[0];
      setRole(defaultRole?.name || '');
    }
  }, [roles, role]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: any = {
      name,
      email,
      role,
      branch_id: branchId === 'none' ? null : Number(branchId)
    };
    if (password) {
      payload.password = password;
    }
    onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 py-3">
      <div className="space-y-2">
        <Label htmlFor="user-name">Nama Lengkap</Label>
        <Input
          id="user-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          placeholder="Masukkan nama lengkap"
          className="bg-background border-input text-foreground placeholder:text-muted-foreground"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="user-email">Email</Label>
        <Input
          id="user-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          placeholder="user@arkanin.id"
          className="bg-background border-input text-foreground placeholder:text-muted-foreground"
        />
      </div>

      {!initialData && (
        <div className="space-y-2">
          <Label htmlFor="user-password">Password</Label>
          <Input
            id="user-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required={!initialData}
            placeholder="••••••••"
            className="bg-background border-input text-foreground placeholder:text-muted-foreground"
          />
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="user-role">Role</Label>
          <Select value={role} onValueChange={setRole} disabled={isLoadingMetadata}>
            <SelectTrigger id="user-role" className="bg-background border-input text-foreground">
              <SelectValue placeholder={isLoadingMetadata ? "Loading roles..." : "Pilih Role"} />
            </SelectTrigger>
            <SelectContent className="border-border bg-popover text-popover-foreground">
              {roles.map((r) => (
                <SelectItem key={`${r.guard_name}:${r.name}`} value={r.name}>
                  {r.name.replace('_', ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="user-branch">Cabang / Branch</Label>
          <Select value={branchId} onValueChange={setBranchId} disabled={isLoadingMetadata}>
            <SelectTrigger id="user-branch" className="bg-background border-input text-foreground">
              <SelectValue placeholder={isLoadingMetadata ? "Loading branches..." : "Pilih Cabang"} />
            </SelectTrigger>
            <SelectContent className="border-border bg-popover text-popover-foreground">
              <SelectItem value="none">Tidak Ada</SelectItem>
              {branches.map((b) => (
                <SelectItem key={b.id} value={b.id.toString()}>
                  {b.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-2 pt-4 border-t border-border">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          className="w-full sm:w-auto min-h-11 sm:min-h-10 border-border hover:bg-accent hover:text-accent-foreground"
        >
          Batal
        </Button>
        <Button
          type="submit"
          disabled={isLoading || isLoadingMetadata}
          className="w-full sm:w-auto min-h-11 sm:min-h-10 bg-primary hover:bg-primary/90 text-primary-foreground"
        >
          {isLoading ? 'Menyimpan...' : 'Simpan User'}
        </Button>
      </div>
    </form>
  );
}

"use client";

import { useId, useState } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePassword } from "./actions";

const schema = z
  .object({
    currentPassword: z.string().min(1, "Isi password lama"),
    newPassword: z.string().min(6, "Password baru minimal 6 karakter"),
    confirmPassword: z.string().min(1, "Ulangi password baru"),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi tidak sama dengan password baru",
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ["newPassword"],
    message: "Password baru harus berbeda dari password lama",
  });

type Values = z.infer<typeof schema>;

export function ChangePasswordForm() {
  const [show, setShow] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  async function onSubmit(values: Values) {
    const formData = new FormData();
    formData.set("currentPassword", values.currentPassword);
    formData.set("newPassword", values.newPassword);

    const result = await changePassword(formData);
    if (!result.success) {
      const message = result.error ?? "Gagal mengganti password, coba lagi";
      if (message === "Password lama salah") {
        setError("currentPassword", { message }, { shouldFocus: true });
      } else {
        toast.error(message);
      }
      return;
    }

    reset();
    setShow(false);
    toast.success("Password berhasil diganti");
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <PasswordField
        label="Password lama"
        autoComplete="current-password"
        show={show}
        error={errors.currentPassword?.message}
        registration={register("currentPassword")}
      />
      <PasswordField
        label="Password baru"
        autoComplete="new-password"
        show={show}
        error={errors.newPassword?.message}
        registration={register("newPassword")}
      />
      <PasswordField
        label="Ulangi password baru"
        autoComplete="new-password"
        show={show}
        error={errors.confirmPassword?.message}
        registration={register("confirmPassword")}
      />

      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="max-md:h-10"
          onClick={() => setShow((s) => !s)}
          aria-pressed={show}
        >
          {show ? <EyeOff className="h-4 w-4 mr-1" /> : <Eye className="h-4 w-4 mr-1" />}
          {show ? "Sembunyikan" : "Tampilkan"}
        </Button>
        <Button type="submit" disabled={isSubmitting} className="max-md:h-10">
          {isSubmitting && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
          Ganti password
        </Button>
      </div>
    </form>
  );
}

function PasswordField({
  label,
  autoComplete,
  show,
  error,
  registration,
}: {
  label: string;
  autoComplete: string;
  show: boolean;
  error?: string;
  registration: UseFormRegisterReturn;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={show ? "text" : "password"}
        autoComplete={autoComplete}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        {...registration}
      />
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

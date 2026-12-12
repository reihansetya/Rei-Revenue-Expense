"use client"

import { DialogContent } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

// DialogContent that is a bottom sheet on phones (within thumb reach) and the
// usual centered dialog from md up. Use inside <Dialog> like DialogContent.
function ResponsiveDialogContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DialogContent>) {
  return (
    <DialogContent
      className={cn(
        // Phone: anchored to the bottom edge, full width, slides up
        "top-auto bottom-0 left-0 w-full max-w-none translate-x-0 translate-y-0 sm:max-w-none",
        "max-h-[90dvh] overflow-y-auto rounded-t-2xl rounded-b-none",
        "pb-[calc(1rem+env(safe-area-inset-bottom))]",
        "max-md:duration-200 max-md:data-open:slide-in-from-bottom max-md:data-closed:slide-out-to-bottom",
        "max-md:data-open:zoom-in-100 max-md:data-closed:zoom-out-100",
        // md and up: back to the centered dialog
        "md:top-1/2 md:bottom-auto md:left-1/2 md:max-w-md md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl md:p-6",
        className
      )}
      {...props}
    >
      {/* Grab handle, phones only */}
      <div
        aria-hidden
        className="mx-auto -mt-1 h-1.5 w-10 rounded-full bg-muted-foreground/30 md:hidden"
      />
      {children}
    </DialogContent>
  )
}

export { ResponsiveDialogContent }

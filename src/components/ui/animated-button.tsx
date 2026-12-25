import * as React from "react"
import { motion, HTMLMotionProps } from "framer-motion"
import { cn } from "@/lib/utils"
import { Slot } from "@radix-ui/react-slot"

interface AnimatedButtonProps extends HTMLMotionProps<"button"> {
  asChild?: boolean
  variant?: "default" | "outline" | "ghost" | "glass" | "link"
  size?: "default" | "sm" | "lg" | "icon"
}

const AnimatedButton = React.forwardRef<HTMLButtonElement, AnimatedButtonProps>(
  ({ className, variant = "default", size = "default", asChild = false, children, ...props }, ref) => {
    const Comp = (asChild ? Slot : motion.button) as any

    const baseStyles = "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer"
    
    const variants = {
      default: "bg-primary text-primary-foreground hover:bg-primary/85",
      outline: "border border-border bg-card text-foreground hover:bg-muted",
      ghost: "hover:bg-muted hover:text-foreground",
      glass: "border border-border bg-card text-foreground hover:bg-muted",
      link: "text-primary underline-offset-4 hover:underline"
    }

    const sizes = {
      default: "h-10 px-4 py-2",
      sm: "h-9 rounded-md px-3",
      lg: "h-11 rounded-md px-8",
      icon: "h-10 w-10",
    }

    const motionProps = !asChild ? {
      whileTap: { scale: 0.98 },
    } : {}

    return (
      // @ts-ignore - handling polymorphism with framer-motion
      <Comp
        ref={ref}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...motionProps}
        {...props}
      >
        {children}
      </Comp>
    )
  }
)
AnimatedButton.displayName = "AnimatedButton"

export { AnimatedButton }

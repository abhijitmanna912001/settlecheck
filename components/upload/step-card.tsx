import { Check } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"

export function StepCard({
  step,
  title,
  description,
  isDone,
  isCurrent,
  children,
}: {
  step: number
  title: string
  description: string
  isDone: boolean
  isCurrent: boolean
  children: React.ReactNode
}) {
  return (
    <Card
      aria-current={isCurrent ? "step" : undefined}
      className={cn(isCurrent && "ring-2 ring-primary")}
    >
      <CardHeader>
        <CardTitle>
          <h2>
            Step {step} of 3: {title}
          </h2>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction>
          {isDone && (
            <Badge variant="secondary">
              <Check aria-hidden />
              Done
            </Badge>
          )}
          {isCurrent && <Badge>Current step</Badge>}
        </CardAction>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

import { Input } from "@/components/ui/input"
import { Search } from "lucide-react"

interface SearchFormProps extends React.ComponentProps<"form"> {
  value?: string
  onValueChange?: (value: string) => void
}

export function SearchForm({ value, onValueChange, className, ...props }: SearchFormProps) {
  return (
    <form className={className} {...props}>
      <div className="relative">
        <Input
          id="search"
          type="search"
          placeholder="Search activities..."
          className="h-8 w-full pl-8 sm:w-[300px]"
          value={value || ''}
          onChange={(e) => onValueChange?.(e.target.value)}
          data-testid="global-search"
          aria-label="Search"
        />
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 select-none opacity-50" />
      </div>
    </form>
  )
}

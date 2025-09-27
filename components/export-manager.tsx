"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Download, FileText, Table, ImageIcon, Code } from "lucide-react"

interface ExportManagerProps {
  sessionId: string
  onExport: (format: string, options: ExportOptions) => void
}

interface ExportOptions {
  includeSources: boolean
  includeAnalysis: boolean
  includeTimestamps: boolean
  format: string
}

export function ExportManager({ sessionId, onExport }: ExportManagerProps) {
  const [exportOptions, setExportOptions] = useState<ExportOptions>({
    includeSources: true,
    includeAnalysis: true,
    includeTimestamps: false,
    format: "pdf",
  })

  const exportFormats = [
    { value: "pdf", label: "PDF Document", icon: FileText },
    { value: "docx", label: "Word Document", icon: FileText },
    { value: "json", label: "JSON Data", icon: Code },
    { value: "csv", label: "CSV Spreadsheet", icon: Table },
    { value: "png", label: "Image Export", icon: ImageIcon },
  ]

  const handleExport = () => {
    onExport(exportOptions.format, exportOptions)
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Download className="h-4 w-4 mr-2" />
          Export
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Export Research Data</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          <div>
            <Label className="text-sm font-medium">Export Format</Label>
            <Select
              value={exportOptions.format}
              onValueChange={(value) => setExportOptions((prev) => ({ ...prev, format: value }))}
            >
              <SelectTrigger className="mt-2">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {exportFormats.map((format) => (
                  <SelectItem key={format.value} value={format.value}>
                    <div className="flex items-center gap-2">
                      <format.icon className="h-4 w-4" />
                      {format.label}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3">
            <Label className="text-sm font-medium">Include in Export</Label>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="sources"
                checked={exportOptions.includeSources}
                onCheckedChange={(checked) => setExportOptions((prev) => ({ ...prev, includeSources: !!checked }))}
              />
              <Label htmlFor="sources" className="text-sm">
                Sources & Citations
              </Label>
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="analysis"
                checked={exportOptions.includeAnalysis}
                onCheckedChange={(checked) => setExportOptions((prev) => ({ ...prev, includeAnalysis: !!checked }))}
              />
              <Label htmlFor="analysis" className="text-sm">
                AI Analysis Data
              </Label>
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="timestamps"
                checked={exportOptions.includeTimestamps}
                onCheckedChange={(checked) => setExportOptions((prev) => ({ ...prev, includeTimestamps: !!checked }))}
              />
              <Label htmlFor="timestamps" className="text-sm">
                Timestamps
              </Label>
            </div>
          </div>

          <Card className="p-3 bg-muted/30">
            <div className="text-sm">
              <div className="font-medium mb-1">Export Preview</div>
              <div className="text-muted-foreground">
                Format: {exportFormats.find((f) => f.value === exportOptions.format)?.label}
                <br />
                Includes:{" "}
                {[
                  exportOptions.includeSources && "Sources",
                  exportOptions.includeAnalysis && "Analysis",
                  exportOptions.includeTimestamps && "Timestamps",
                ]
                  .filter(Boolean)
                  .join(", ") || "Messages only"}
              </div>
            </div>
          </Card>

          <Button onClick={handleExport} className="w-full">
            <Download className="h-4 w-4 mr-2" />
            Export Research Data
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

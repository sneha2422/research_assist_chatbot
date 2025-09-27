"use client"

import { useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { useDropzone } from "react-dropzone"
import { Upload, File as FileIcon, X, CheckCircle, AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"

interface FileUploadProps {
  onFilesUploaded: (files: UploadedFile[]) => void
  maxFiles?: number
  acceptedTypes?: string[]
}

interface UploadedFile {
  id: string
  name: string
  size: number
  type: string
  status: "uploading" | "completed" | "error"
  progress: number
  content?: string
}

export function FileUpload({ onFilesUploaded, maxFiles = 10, acceptedTypes }: FileUploadProps) {
  const [files, setFiles] = useState<UploadedFile[]>([])

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const newFiles: UploadedFile[] = acceptedFiles.map((file) => ({
      id: Math.random().toString(36).substr(2, 9),
      name: file.name,
      size: file.size,
      type: file.type,
      status: "uploading",
      progress: 0,
    }))

  setFiles((prev) => [...prev, ...newFiles]);

  // Upload files to server
  ;(async () => {
      const form = new FormData()
      acceptedFiles.forEach((f) => form.append('file', f))
      // attach sessionId if available (UI passes it via fields later)
      try {
        const res = await fetch('/api/upload', { method: 'POST', body: form })
        const json = await res.json()
        if (res.ok) {
          // mark files as completed and call callback with server metadata
          setFiles((prev) => prev.map((pf) => ({ ...pf, progress: 100, status: 'completed' })))
          onFilesUploaded((json.files || []).map((f: any) => ({ id: f.id, name: f.name, size: f.size, type: f.mimetype, status: 'completed', progress: 100, content: f.content })))
        } else {
          setFiles((prev) => prev.map((pf) => ({ ...pf, status: 'error' })))
        }
      } catch (err) {
        console.error('Upload failed', err)
        setFiles((prev) => prev.map((pf) => ({ ...pf, status: 'error' })))
      }
    })()
  }, [])

  const simulateUpload = (file: UploadedFile) => {
    const interval = setInterval(() => {
      setFiles((prev) =>
        prev.map((f) => {
          if (f.id === file.id) {
            const newProgress = Math.min(f.progress + Math.random() * 30, 100)
            return {
              ...f,
              progress: newProgress,
              status: newProgress === 100 ? "completed" : "uploading",
            }
          }
          return f
        }),
      )
    }, 200)

    setTimeout(() => {
      clearInterval(interval)
      setFiles((prev) => prev.map((f) => (f.id === file.id ? { ...f, progress: 100, status: "completed" } : f)))
    }, 2000)
  }

  const removeFile = (fileId: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== fileId))
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    maxFiles,
    accept: acceptedTypes ? acceptedTypes.reduce((acc, type) => ({ ...acc, [type]: [] }), {}) : undefined,
  })

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
  }

  return (
    <div className="space-y-4">
      <div
        {...getRootProps()}
        className={cn(
          "border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors",
          isDragActive ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50",
        )}
      >
        <input {...getInputProps()} />
        <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
        <div className="text-lg font-medium mb-2">{isDragActive ? "Drop files here..." : "Upload Research Files"}</div>
        <p className="text-muted-foreground mb-4">Drag & drop files here, or click to select files</p>
        <p className="text-sm text-muted-foreground">Supports: PDF, DOC, TXT, CSV, XLS, PPT, Images, and more</p>
      </div>

      {files.length > 0 && (
        <div className="space-y-2">
          <h4 className="font-medium">Uploaded Files ({files.length})</h4>
          {files.map((file) => (
            <Card key={file.id} className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 flex-1">
                    <FileIcon className="h-5 w-5 text-muted-foreground" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{file.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {formatFileSize(file.size)} • {file.type || "Unknown type"}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {file.status === "uploading" && (
                    <div className="w-24">
                      <Progress value={file.progress} className="h-2" />
                    </div>
                  )}
                  {file.status === "completed" && (
                    <Badge variant="secondary" className="bg-green-500/10 text-green-600">
                      <CheckCircle className="h-3 w-3 mr-1" />
                      Ready
                    </Badge>
                  )}
                  {file.status === "error" && (
                    <Badge variant="destructive">
                      <AlertCircle className="h-3 w-3 mr-1" />
                      Error
                    </Badge>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => removeFile(file.id)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

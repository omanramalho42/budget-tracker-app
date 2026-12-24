"use client"
 
import { useTranslations } from 'next-intl'
import { Upload, X } from "lucide-react"
import * as React from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  FileUpload,
  FileUploadDropzone,
  FileUploadItem,
  FileUploadItemDelete,
  FileUploadItemMetadata,
  FileUploadItemPreview,
  FileUploadList,
  FileUploadTrigger,
} from "@/components/ui/file-upload"

interface FileUpLoaderProps {
  files?: File[];
  onChange: (ev: any) => void;
}
 
const FileUploader:React.FC<FileUpLoaderProps> = ({ files = [], onChange }) => {
  const t = useTranslations('FileUploader')
  const onFileReject = React.useCallback((file: File, message: string) => {
    toast(message, {
      description: t('fileRejected', { value: file.name.length > 20 ? `${file.name.slice(0, 20)}...` : file.name }),
    })
  }, [])
 
  return (
    <FileUpload
      maxFiles={1}
      maxSize={5 * 1024 * 1024}
      className="w-full max-w-md"
      value={files}
      onValueChange={onChange}
      onFileReject={onFileReject}
      multiple
    >
      <FileUploadDropzone>
        <div className="flex flex-col items-center gap-1 text-center">
          <div className="flex items-center justify-center rounded-full border p-2.5">
            <Upload className="size-6 text-muted-foreground" />
          </div>
          <p className="font-medium text-sm">{t('dragAndDropFilesHere')}</p>
          <p className="text-muted-foreground text-xs">
            {t('orClickToBrowseUpTo')}
          </p>
        </div>
        <FileUploadTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="mt-2 w-fit"
          >
            {t('browseFiles')}
          </Button>
        </FileUploadTrigger>
      </FileUploadDropzone>
      <FileUploadList>
        {files.map((file, index) => (
          <FileUploadItem key={index} value={file}>
            <FileUploadItemPreview />
            <FileUploadItemMetadata />
            <FileUploadItemDelete asChild>
              <Button variant="ghost" size="icon" className="size-7">
                <X />
              </Button>
            </FileUploadItemDelete>
          </FileUploadItem>
        ))}
      </FileUploadList>
    </FileUpload>
  )
}

export default FileUploader
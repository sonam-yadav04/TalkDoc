export function uploadDocuments(req, res) {
  // The upload middleware has already checked count, size, type and the
  // %PDF- signature, and cleaned each file name into file.safeName.
  const uploadedFiles = req.files.map((file) => ({
    filename: file.safeName,
    size: file.size,
  }));

  res.status(200).json({ files: uploadedFiles });
}
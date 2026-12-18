Add-Type -AssemblyName System.Drawing

function New-ShisaArtwork {
  param([string]$Path, [int]$Size, [bool]$Transparent)
  $bitmap = New-Object System.Drawing.Bitmap($Size, $Size)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $background = [System.Drawing.ColorTranslator]::FromHtml('#FF4A1C')
  $graphics.Clear($(if ($Transparent) { [System.Drawing.Color]::Transparent } else { $background }))
  $graphics.ScaleTransform($Size / 100.0, $Size / 100.0)
  $flame = New-Object System.Drawing.Drawing2D.GraphicsPath
  $flame.StartFigure()
  $flame.AddBezier(50, 17, 54, 33, 71, 37, 73, 55)
  $flame.AddBezier(73, 55, 77, 72, 64, 83, 50, 83)
  $flame.AddBezier(50, 83, 35, 83, 25, 73, 27, 58)
  $flame.AddBezier(27, 58, 29, 46, 39, 39, 41, 30)
  $flame.AddBezier(41, 30, 44, 37, 44, 43, 44, 46)
  $flame.AddBezier(44, 46, 51, 37, 52, 27, 50, 17)
  $flame.CloseFigure()
  $outer = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml('#FFF6EA'))
  $graphics.FillPath($outer, $flame)
  $core = New-Object System.Drawing.Drawing2D.GraphicsPath
  $core.AddBezier(51, 48, 54, 58, 62, 62, 61, 70)
  $core.AddBezier(61, 70, 60, 77, 55, 80, 50, 80)
  $core.AddBezier(50, 80, 43, 80, 39, 75, 40, 69)
  $core.AddBezier(40, 69, 41, 60, 48, 56, 51, 48)
  $core.CloseFigure()
  $inner = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml('#FFB627'))
  $graphics.FillPath($inner, $core)
  $bitmap.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
  $inner.Dispose(); $outer.Dispose(); $core.Dispose(); $flame.Dispose(); $graphics.Dispose(); $bitmap.Dispose()
}

$imageRoot = Join-Path (Get-Location) 'assets/images'
New-ShisaArtwork (Join-Path $imageRoot 'icon.png') 1024 $false
New-ShisaArtwork (Join-Path $imageRoot 'android-icon-foreground.png') 1024 $true
New-ShisaArtwork (Join-Path $imageRoot 'splash-icon.png') 512 $true
New-ShisaArtwork (Join-Path $imageRoot 'favicon.png') 48 $false

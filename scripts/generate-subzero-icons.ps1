Add-Type -AssemblyName System.Drawing
$publicDir = Join-Path $PSScriptRoot '../artifacts/exam-progress-dashboard/public'
foreach ($size in @(192, 512)) {
  $bitmap = [System.Drawing.Bitmap]::new($size, $size)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.Clear([System.Drawing.ColorTranslator]::FromHtml('#17191d'))
  $graphics.ScaleTransform($size / 64.0, $size / 64.0)
  $white = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::White)
  $accent = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#a8b3c4'))
  function New-SubzeroPoints($coordinates) {
    $points = [System.Drawing.PointF[]]::new($coordinates.Count / 2)
    for ($i = 0; $i -lt $coordinates.Count; $i += 2) {
      $points[$i / 2] = [System.Drawing.PointF]::new($coordinates[$i], $coordinates[$i + 1])
    }
    return ,$points
  }
  $graphics.FillPolygon($white, (New-SubzeroPoints @(15,17,49,17,49,24,27,40,49,40,49,47,15,47,15,40,37,24,15,24)))
  $graphics.FillPolygon($accent, (New-SubzeroPoints @(15,29,26,29,15,37)))
  $graphics.FillPolygon($accent, (New-SubzeroPoints @(49,27,49,35,38,35)))
  $bitmap.Save((Join-Path $publicDir "icon-$size.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $accent.Dispose()
  $white.Dispose()
  $graphics.Dispose()
  $bitmap.Dispose()
}

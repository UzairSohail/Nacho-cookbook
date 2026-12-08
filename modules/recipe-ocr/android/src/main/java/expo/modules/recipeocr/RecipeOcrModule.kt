package expo.modules.recipeocr

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.Rect
import android.net.Uri
import android.os.Build
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import kotlin.math.max

/** Big enough for small print on a photo of a whole page, small enough to read quickly. */
private const val MAX_SIDE = 2400

/**
 * Reads the text in a photo with ML Kit, on the device. Returns the blocks of
 * text with their lines and positions, so the app can put two-column pages in
 * reading order.
 */
class RecipeOcrModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("RecipeOcr")

    AsyncFunction("recognize") { uriString: String, promise: Promise ->
      try {
        val context = appContext.reactContext ?: throw Exception("The app isn't ready yet.")
        val uri = if (uriString.startsWith("content://") || uriString.startsWith("file://")) {
          Uri.parse(uriString)
        } else {
          Uri.fromFile(File(uriString))
        }
        val image = loadImage(context, uri)
        val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
        recognizer.process(image)
          .addOnSuccessListener { result ->
            val blocks = result.textBlocks.mapNotNull { block ->
              val box = block.boundingBox ?: return@mapNotNull null
              box(box) + mapOf(
                "lines" to block.lines.mapNotNull { line ->
                  line.boundingBox?.let { box(it) + mapOf("text" to line.text) }
                }
              )
            }
            recognizer.close()
            promise.resolve(blocks)
          }
          .addOnFailureListener { error ->
            recognizer.close()
            promise.reject(CodedException("ERR_RECOGNIZE", describe(error), error))
          }
      } catch (error: Throwable) {
        // Throwable, not Exception: a missing native library or running out of
        // memory are Errors, and would otherwise crash the app.
        promise.reject(CodedException("ERR_OPEN", describe(error), error))
      }
    }
  }

  /**
   * The picture as an upright bitmap no bigger than MAX_SIDE. Decoding it here,
   * rather than with InputImage.fromFilePath, handles any picture Android can
   * open (JPEG, PNG, WebP, HEIC, screenshots with odd EXIF data) and keeps big
   * camera photos from using too much memory. Falls back to ML Kit's own
   * loader if Android's decoder can't open it.
   */
  private fun loadImage(context: Context, uri: Uri): InputImage {
    val bitmap = try {
      decodeBitmap(context, uri)
    } catch (error: Throwable) {
      null
    }
    return if (bitmap != null) InputImage.fromBitmap(bitmap, 0) else InputImage.fromFilePath(context, uri)
  }

  private fun decodeBitmap(context: Context, uri: Uri): Bitmap? {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      // ImageDecoder turns the picture upright from its EXIF data.
      val source = if (uri.scheme == "file") {
        ImageDecoder.createSource(File(uri.path!!))
      } else {
        ImageDecoder.createSource(context.contentResolver, uri)
      }
      return ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
        decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        val side = max(info.size.width, info.size.height)
        if (side > MAX_SIDE) {
          val scale = MAX_SIDE.toFloat() / side
          decoder.setTargetSize(
            max(1, (info.size.width * scale).toInt()),
            max(1, (info.size.height * scale).toInt())
          )
        }
      }
    }
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
    var sample = 1
    while (max(bounds.outWidth, bounds.outHeight) / sample > MAX_SIDE) sample *= 2
    val options = BitmapFactory.Options().apply { inSampleSize = sample }
    return context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) }
  }

  /** A short technical reason for the app to show, so a failure can be traced. */
  private fun describe(error: Throwable): String {
    val name = error.javaClass.simpleName.ifEmpty { "Error" }
    val message = error.message?.take(200)
    return if (message.isNullOrBlank()) name else "$name: $message"
  }

  private fun box(r: Rect): Map<String, Any> = mapOf(
    "left" to r.left,
    "top" to r.top,
    "width" to r.width(),
    "height" to r.height()
  )
}

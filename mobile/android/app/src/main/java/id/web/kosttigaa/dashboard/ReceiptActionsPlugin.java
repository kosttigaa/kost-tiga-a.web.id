package id.web.kosttigaa.dashboard;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.print.PrintManager;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;

@CapacitorPlugin(name = "ReceiptActions")
public class ReceiptActionsPlugin extends Plugin {
    @PluginMethod
    public void savePdf(PluginCall call) {
        String data = call.getString("data");
        String fileName = call.getString("fileName");
        if (data == null || data.isEmpty() || fileName == null || fileName.isEmpty()) {
            call.reject("PDF atau nama berkas tidak tersedia.");
            return;
        }

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/pdf");
        intent.putExtra(Intent.EXTRA_TITLE, fileName.replaceAll("[/\\\\]", "_"));
        try {
            startActivityForResult(call, intent, "savePdfResult");
        } catch (android.content.ActivityNotFoundException e) {
            call.reject("Pemilih berkas tidak tersedia.", e);
        }
    }

    @ActivityCallback
    private void savePdfResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK) {
            JSObject response = new JSObject();
            response.put("cancelled", true);
            call.resolve(response);
            return;
        }
        Intent intent = result.getData();
        Uri uri = intent != null ? intent.getData() : null;
        if (uri == null) {
            call.reject("Lokasi penyimpanan tidak tersedia.");
            return;
        }
        try (OutputStream output = getContext().getContentResolver().openOutputStream(uri)) {
            if (output == null) {
                call.reject("Berkas PDF tidak dapat dibuka untuk ditulis.");
                return;
            }
            output.write(Base64.decode(call.getString("data"), Base64.DEFAULT));
        } catch (IOException | IllegalArgumentException | SecurityException e) {
            call.reject("Gagal menyimpan PDF kuitansi.", e);
            return;
        }
        call.resolve();
    }

    @PluginMethod
    public void printReceipt(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            PrintManager manager = (PrintManager) getContext().getSystemService(Activity.PRINT_SERVICE);
            if (manager == null) {
                call.reject("Layanan cetak tidak tersedia.");
                return;
            }
            try {
                manager.print("Kuitansi Kost Tiga A", getBridge().getWebView().createPrintDocumentAdapter("Kuitansi Kost Tiga A"), null);
                call.resolve();
            } catch (IllegalStateException | SecurityException e) {
                call.reject("Gagal membuka layanan cetak.", e);
            }
        });
    }
}

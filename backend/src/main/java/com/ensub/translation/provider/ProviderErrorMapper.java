package com.ensub.translation.provider;

import com.ensub.translation.exception.ProviderTimeoutException;
import com.ensub.translation.exception.ProviderUnavailableException;
import java.net.SocketTimeoutException;
import java.net.http.HttpTimeoutException;
import org.springframework.http.HttpStatusCode;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientException;

final class ProviderErrorMapper {

    private ProviderErrorMapper() {
    }

    static RuntimeException map(String providerCode, String action, RestClientException e) {
        if (isTimeout(e)) {
            return new ProviderTimeoutException(providerCode, action + " timed out");
        }
        if (e instanceof HttpStatusCodeException httpError) {
            HttpStatusCode status = httpError.getStatusCode();
            return new ProviderUnavailableException(
                    providerCode, action + " failed with upstream HTTP " + status.value());
        }
        if (e instanceof ResourceAccessException) {
            return new ProviderUnavailableException(providerCode, action + " failed: provider unreachable");
        }
        return new ProviderUnavailableException(providerCode, action + " failed with invalid response");
    }

    static boolean isTimeout(Throwable error) {
        Throwable current = error;
        while (current != null) {
            if (current instanceof SocketTimeoutException || current instanceof HttpTimeoutException) {
                return true;
            }
            Throwable next = current.getCause();
            if (next == current) {
                break;
            }
            current = next;
        }
        return false;
    }
}

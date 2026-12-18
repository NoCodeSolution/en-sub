package com.ensub.translation;

import static org.assertj.core.api.Assertions.assertThat;

import com.ensub.translation.api.TranslationController;
import com.ensub.translation.config.TranslationClientConfig;
import com.ensub.translation.provider.DictionaryDataProvider;
import com.ensub.translation.provider.TranslationProvider;
import com.ensub.translation.service.TranslationCache;
import com.ensub.translation.service.TranslationService;
import com.ensub.translation.service.WordNormalizer;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;

class TranslationBeansWiringTest {

    @Test
    void wiresTranslationModuleBeansWithDefaultConfiguration() {
        try (var context = new AnnotationConfigApplicationContext(TranslationModuleConfig.class)) {
            assertThat(context.getBean(TranslationProvider.class).getProviderCode()).isEqualTo("libretranslate");
            assertThat(context.getBean(DictionaryDataProvider.class).getProviderCode()).isEqualTo("free-dictionary");
            assertThat(context.getBean(TranslationService.class)).isNotNull();
            assertThat(context.getBean(TranslationController.class)).isNotNull();
            assertThat(context.getBean(TranslationCache.class)).isNotNull();
        }
    }

    @Configuration
    @ComponentScan(basePackages = "com.ensub.translation")
    static class TranslationModuleConfig {
    }
}

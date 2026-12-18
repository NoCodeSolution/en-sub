package com.ensub.translation.api;

import com.ensub.translation.api.dto.PhraseTranslationResponse;
import com.ensub.translation.api.dto.SentenceTranslationResponse;
import com.ensub.translation.api.dto.TranslatePhraseRequest;
import com.ensub.translation.api.dto.TranslateSentenceRequest;
import com.ensub.translation.api.dto.TranslateWordRequest;
import com.ensub.translation.api.dto.WordTranslationResponse;
import com.ensub.translation.service.TranslationService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/translations")
public class TranslationController {

    private final TranslationService translationService;

    public TranslationController(TranslationService translationService) {
        this.translationService = translationService;
    }

    @PostMapping("/word")
    public WordTranslationResponse translateWord(@Valid @RequestBody TranslateWordRequest request) {
        return translationService.translateWord(request);
    }

    @PostMapping("/phrase")
    public PhraseTranslationResponse translatePhrase(@Valid @RequestBody TranslatePhraseRequest request) {
        return translationService.translatePhrase(request);
    }

    @PostMapping("/sentence")
    public SentenceTranslationResponse translateSentence(@Valid @RequestBody TranslateSentenceRequest request) {
        return translationService.translateSentence(request);
    }
}

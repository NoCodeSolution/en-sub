package com.ensub.media.service;

import java.util.Collection;

public interface MediaSourceItemsDeletionListener {

    void beforeItemsDeleted(Collection<Long> mediaSourceItemIds);
}

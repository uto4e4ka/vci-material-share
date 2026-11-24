package com.vci_material_share.vci_material_share.repository;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;

import com.vci_material_share.vci_material_share.domain.Category;

import java.util.List;

public interface CategoryRepository extends JpaRepository<Category, Integer>{
    List<Category> findByChildrenIsEmpty(Sort sort);
}
